const fs = require('fs');

function replaceInFile(file, replacements) {
    let content = fs.readFileSync(file, 'utf8');
    for (const [search, replace] of replacements) {
        content = content.replace(search, replace);
    }
    fs.writeFileSync(file, content);
    console.log(`Updated ${file}`);
}

replaceInFile('frontend/src/routes/seller.application.tsx', [
    [/roles=\{\["customer", "brand"\]\}/g, 'roles={["customer", "seller"]}'],
    [/user\?\.role === "brand"/g, 'user?.role === "seller"'],
    [/user\.brandStatus/g, 'user.sellerStatus']
]);

replaceInFile('frontend/src/routes/seller.onboarding.tsx', [
    [/roles=\{\["customer", "brand"\]\}/g, 'roles={["customer", "seller"]}']
]);

replaceInFile('frontend/src/routes/wishlist.tsx', [
    [/roles=\{\["customer", "brand", "admin"\]\}/g, 'roles={["customer", "seller", "admin"]}']
]);

replaceInFile('frontend/src/routes/seller.tsx', [
    [/roles=\{\["brand"\]\}/g, 'roles={["seller"]}'],
    [/user\.brandStatus/g, 'user.sellerStatus'],
    [/user\?\.brandStatus/g, 'user?.sellerStatus']
]);

replaceInFile('frontend/src/components/auth-experience.tsx', [
    [/role === "brand"/g, 'role === "seller"'],
    [/user\.role === "brand"/g, 'user.role === "seller"'],
    [/user\?\.role === "brand"/g, 'user?.role === "seller"'],
    [/user\.brandStatus/g, 'user.sellerStatus'],
    [/value="brand"/g, 'value="seller"']
]);

replaceInFile('frontend/src/components/site-header.tsx', [
    [/user\.role === "brand"/g, 'user.role === "seller"'],
    [/user\?\.role === "brand"/g, 'user?.role === "seller"']
]);
