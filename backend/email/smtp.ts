import net from "node:net";
import tls from "node:tls";
import crypto from "node:crypto";

export type SmtpConnectionOptions = {
  host: string;
  port: number;
  secure: boolean;
  requireTls?: boolean;
  user: string;
  password: string;
  timeoutMs?: number;
};

export type SmtpSendOptions = SmtpConnectionOptions & {
  from: string;
  to: string;
  replyTo?: string;
  subject: string;
  html: string;
  text?: string;
};

type SmtpResponse = {
  code: number;
  lines: string[];
};

function extractBareAddress(address: string): string {
  const match = address.match(/<([^>]+)>/);
  return (match ? match[1] : address).trim();
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function encodeSubjectIfNeeded(subject: string): string {
  const clean = sanitizeHeaderValue(subject);
  // RFC 2047 UTF-8 Base64 encoding when non-ASCII characters are present
  if (/[^\x20-\x7E]/.test(clean)) {
    return `=?UTF-8?B?${Buffer.from(clean, "utf8").toString("base64")}?=`;
  }
  return clean;
}

function dotStuff(body: string): string {
  return body
    .replace(/\r?\n/g, "\r\n")
    .split("\r\n")
    .map((line) => (line.startsWith(".") ? `.${line}` : line))
    .join("\r\n");
}

function createRfc5322Message(opts: SmtpSendOptions, messageId: string): string {
  const boundary = `fc_${crypto.randomBytes(12).toString("hex")}`;
  const textBody =
    opts.text?.trim() ||
    opts.html
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const headers = [
    `Date: ${new Date().toUTCString()}`,
    `From: ${sanitizeHeaderValue(opts.from)}`,
    `To: ${sanitizeHeaderValue(opts.to)}`,
    ...(opts.replyTo ? [`Reply-To: ${sanitizeHeaderValue(opts.replyTo)}`] : []),
    `Subject: ${encodeSubjectIfNeeded(opts.subject)}`,
    `Message-ID: ${messageId}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];

  const parts = [
    `--${boundary}`,
    'Content-Type: text/plain; charset="utf-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(textBody, "utf8")
      .toString("base64")
      .replace(/(.{76})/g, "$1\r\n")
      .trimEnd(),
    `--${boundary}`,
    'Content-Type: text/html; charset="utf-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(opts.html, "utf8")
      .toString("base64")
      .replace(/(.{76})/g, "$1\r\n")
      .trimEnd(),
    `--${boundary}--`,
  ];

  return `${headers.join("\r\n")}\r\n\r\n${dotStuff(parts.join("\r\n"))}`;
}

class SmtpClient {
  private socket: net.Socket | tls.TLSSocket;
  private buffer = "";
  private pendingResolve: ((res: SmtpResponse) => void) | null = null;
  private pendingReject: ((err: Error) => void) | null = null;
  private closed = false;
  private isEncrypted = false;
  public capabilities = "";

  private constructor(socket: net.Socket | tls.TLSSocket, isEncrypted = false) {
    this.socket = socket;
    this.isEncrypted = isEncrypted;
    this.attachListeners(socket);
  }

  private attachListeners(sock: net.Socket | tls.TLSSocket) {
    sock.setEncoding("utf8");
    sock.on("data", (chunk: string) => {
      this.buffer += chunk;
      this.tryFlushResponse();
    });
    sock.on("error", (err: Error) => {
      this.closed = true;
      this.rejectPending(err);
    });
    sock.on("close", () => {
      this.closed = true;
      this.rejectPending(new Error("SMTP connection closed unexpectedly."));
    });
    sock.on("timeout", () => {
      this.closed = true;
      sock.destroy();
      this.rejectPending(new Error("SMTP connection timed out."));
    });
  }

  private rejectPending(err: Error) {
    if (this.pendingReject) {
      const rej = this.pendingReject;
      this.pendingResolve = null;
      this.pendingReject = null;
      rej(err);
    }
  }

  private tryFlushResponse() {
    if (!this.pendingResolve) return;
    const lines = this.buffer.split(/\r?\n/);
    // Last element is partial line unless buffer ends with \n
    if (!this.buffer.endsWith("\n")) return;
    const completeLines = lines.slice(0, -1).filter((l) => l.length > 0);
    if (completeLines.length === 0) return;

    const lastLine = completeLines[completeLines.length - 1];
    // Multi-line SMTP responses have '-' at index 3; final line has ' ' (or length 3)
    if (/^\d{3}(?: |$)/.test(lastLine)) {
      const code = parseInt(lastLine.slice(0, 3), 10);
      this.buffer = "";
      const res = this.pendingResolve;
      this.pendingResolve = null;
      this.pendingReject = null;
      res({ code, lines: completeLines });
    }
  }

  private readResponse(): Promise<SmtpResponse> {
    if (this.closed) {
      return Promise.reject(new Error("SMTP socket is closed."));
    }
    return new Promise((resolve, reject) => {
      this.pendingResolve = resolve;
      this.pendingReject = reject;
      this.tryFlushResponse();
    });
  }

  async command(cmd: string, expectedCodes: number[]): Promise<SmtpResponse> {
    this.socket.write(`${cmd}\r\n`);
    const res = await this.readResponse();
    if (!expectedCodes.includes(res.code)) {
      throw new Error(`SMTP error (${res.code}): ${res.lines.join(" | ")}`);
    }
    return res;
  }

  static async connect(opts: SmtpConnectionOptions): Promise<SmtpClient> {
    const timeoutMs = opts.timeoutMs ?? 12000;
    const requireTls = opts.requireTls ?? true;
    const sock = opts.secure
      ? tls.connect({
          host: opts.host,
          port: opts.port,
          servername: opts.host,
          rejectUnauthorized: true,
          timeout: timeoutMs,
        })
      : net.connect({ host: opts.host, port: opts.port, timeout: timeoutMs });
    sock.setTimeout(timeoutMs);

    // Attach listeners synchronously before handshake completes so initial 220 bytes are never missed
    const client = new SmtpClient(sock, opts.secure);

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const onError = (err: Error) => {
        if (settled) return;
        settled = true;
        sock.off("timeout", onTimeout);
        reject(err);
      };
      const onTimeout = () => {
        if (settled) return;
        settled = true;
        sock.off("error", onError);
        sock.destroy();
        reject(new Error("SMTP connection timed out."));
      };
      const readyEvent = opts.secure ? "secureConnect" : "connect";
      sock.once(readyEvent, () => {
        if (settled) return;
        settled = true;
        sock.off("error", onError);
        sock.off("timeout", onTimeout);
        resolve();
      });
      sock.once("error", onError);
      sock.once("timeout", onTimeout);
    });

    const greeting = await client.readResponse();
    if (greeting.code !== 220) {
      client.close();
      throw new Error(`Unexpected SMTP greeting (${greeting.code}): ${greeting.lines.join(" ")}`);
    }

    let ehlo = await client.command(`EHLO frashioncart.com`, [250]);

    if (!opts.secure) {
      const supportsStartTls = ehlo.lines.some((l) => l.toUpperCase().includes("STARTTLS"));
      if (!supportsStartTls) {
        if (requireTls) {
          client.close();
          throw new Error(
            "SMTP server does not advertise required STARTTLS encryption; aborting to prevent credential downgrade.",
          );
        }
      } else {
        await client.command("STARTTLS", [220]);
        // Detach plaintext listeners before TLS upgrade so pre-upgrade events cannot race
        client.socket.removeAllListeners();
        const upgraded = await new Promise<tls.TLSSocket>((resolve, reject) => {
          let settled = false;
          const tlsSock = tls.connect(
            {
              socket: client.socket as net.Socket,
              host: opts.host,
              servername: opts.host,
              rejectUnauthorized: true,
              timeout: timeoutMs,
            },
            () => {
              if (settled) return;
              settled = true;
              tlsSock.off("error", onUpgradeError);
              tlsSock.off("timeout", onUpgradeTimeout);
              resolve(tlsSock);
            },
          );
          const onUpgradeError = (err: Error) => {
            if (settled) return;
            settled = true;
            tlsSock.destroy();
            reject(err);
          };
          const onUpgradeTimeout = () => {
            if (settled) return;
            settled = true;
            tlsSock.destroy();
            reject(new Error("SMTP STARTTLS handshake timed out."));
          };
          tlsSock.once("error", onUpgradeError);
          tlsSock.once("timeout", onUpgradeTimeout);
          tlsSock.setTimeout(timeoutMs);
        });
        client.socket = upgraded;
        client.isEncrypted = true;
        client.buffer = "";
        client.attachListeners(upgraded);
        ehlo = await client.command(`EHLO frashioncart.com`, [250]);
      }
    }

    client.capabilities = ehlo.lines.join(" ").toUpperCase();
    return client;
  }

  async authenticate(user: string, password: string, requireTls = true): Promise<void> {
    if (requireTls && !this.isEncrypted) {
      throw new Error("Refusing SMTP authentication over an unencrypted connection.");
    }
    const authToken = Buffer.from(`\u0000${user}\u0000${password}`, "utf8").toString("base64");
    const supportsPlain = !this.capabilities || this.capabilities.includes("PLAIN");
    if (supportsPlain) {
      try {
        await this.command(`AUTH PLAIN ${authToken}`, [235]);
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "";
        // Do not mask explicit 535/534 authentication failures with a blind retry
        if (/\(53[45]\)/.test(msg) || this.closed) {
          throw err;
        }
      }
    }
    await this.command("AUTH LOGIN", [334]);
    await this.command(Buffer.from(user, "utf8").toString("base64"), [334]);
    await this.command(Buffer.from(password, "utf8").toString("base64"), [235]);
  }

  close() {
    if (!this.closed) {
      this.closed = true;
      try {
        this.socket.write("QUIT\r\n");
      } catch {
        // ignore write errors on teardown
      }
      this.socket.end();
    }
  }
}

/** Verifies SMTP connectivity and credentials with EHLO + AUTH. */
export async function verifySmtpConnection(opts: SmtpConnectionOptions): Promise<void> {
  const client = await SmtpClient.connect(opts);
  try {
    await client.authenticate(opts.user, opts.password, opts.requireTls ?? true);
  } finally {
    client.close();
  }
}

/** Sends an RFC 5322 multipart email over TLS SMTP and returns the generated Message-ID. */
export async function sendSmtpMail(opts: SmtpSendOptions): Promise<{ messageId: string }> {
  const fromAddr = extractBareAddress(opts.from);
  const toAddr = extractBareAddress(opts.to);
  const domain = fromAddr.includes("@") ? fromAddr.split("@")[1] : "frashioncart.com";
  const messageId = `<fc_${Date.now()}_${crypto.randomBytes(6).toString("hex")}@${domain}>`;
  const payload = createRfc5322Message(opts, messageId);

  const client = await SmtpClient.connect(opts);
  try {
    await client.authenticate(opts.user, opts.password, opts.requireTls ?? true);
    await client.command(`MAIL FROM:<${fromAddr}>`, [250]);
    await client.command(`RCPT TO:<${toAddr}>`, [250, 251]);
    await client.command("DATA", [354]);
    await client.command(`${payload}\r\n.`, [250]);
    return { messageId };
  } finally {
    client.close();
  }
}
