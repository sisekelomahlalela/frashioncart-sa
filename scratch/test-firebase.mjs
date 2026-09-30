async function runTests() {
  const url = "http://localhost:3000/api/test-firebase-auth";

  console.log("--- Test A: No Authorization header ---");
  const resA = await fetch(url);
  console.log(`Status: ${resA.status}`);
  console.log(`Body: ${await resA.text()}\n`);

  console.log("--- Test B: Malformed Authorization header ---");
  const resB = await fetch(url, { headers: { Authorization: "Basic dGVzdA==" } });
  console.log(`Status: ${resB.status}`);
  console.log(`Body: ${await resB.text()}\n`);

  console.log("--- Test C: Invalid token ---");
  const resC = await fetch(url, { headers: { Authorization: "Bearer this-is-an-invalid-token" } });
  console.log(`Status: ${resC.status}`);
  console.log(`Body: ${await resC.text()}\n`);
}

runTests().catch(console.error);
