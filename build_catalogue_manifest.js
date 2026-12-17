// Run against the published metadata folder, not the source checkout.
const fs = require("node:fs");
const path = require("node:path");

const folder = process.argv[2] || "metadata";
if (!fs.statSync(folder).isDirectory()) throw new Error(`Not a directory: ${folder}`);

function listXml(directory, relative = "") {
    return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const name = relative ? `${relative}/${entry.name}` : entry.name;
        if (entry.isDirectory()) return listXml(path.join(directory, entry.name), name);
        return entry.isFile() && /\.xml$/i.test(entry.name) ? [name] : [];
    });
}

const files = listXml(folder).sort();
fs.writeFileSync(path.join(folder, "manifest.json"), `${JSON.stringify(files, null, 2)}\n`, "utf8");
console.log(`Listed ${files.length} XML files in ${path.join(folder, "manifest.json")}`);
