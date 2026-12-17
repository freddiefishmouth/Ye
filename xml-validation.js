const MAX_XML_BYTES = 2 * 1024 * 1024;
const MAX_CATALOGUE_FILES = 1000;
const MAX_MANIFEST_BYTES = 256 * 1024;

async function readLimitedFile(file, limit = MAX_XML_BYTES) {
    if (file.size > limit) throw new Error(`File exceeds the ${limit / 1024 / 1024} MB limit.`);
    const text = await file.text();
    if (new TextEncoder().encode(text).length > limit) throw new Error("File exceeds the allowed size limit.");
    return text;
}

async function readLimitedResponse(response, limit) {
    const length = Number(response.headers.get("content-length"));
    if (length > limit) throw new Error("Response exceeds the allowed size limit.");
    if (!response.body) throw new Error("Streaming response is unavailable; cannot safely read this file.");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let size = 0;
    let text = "";
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > limit) {
                await reader.cancel();
                throw new Error("Response exceeds the allowed size limit.");
            }
            text += decoder.decode(value, { stream: true });
        }
        return text + decoder.decode();
    } finally {
        reader.releaseLock();
    }
}

function parseSafeXml(text) {
    if (new TextEncoder().encode(text).length > MAX_XML_BYTES) throw new Error("XML exceeds the 2 MB limit.");
    if (/<!DOCTYPE\b/i.test(text)) throw new Error("XML document type declarations are not supported.");
    const xml = new DOMParser().parseFromString(text, "application/xml");
    if (xml.querySelector("parsererror")) throw new Error("The selected file is not valid XML.");
    return xml;
}

function validateXml(text) {
    const root = parseSafeXml(text).documentElement;
    if (root.tagName !== metadataSchema.root || root.namespaceURI || root.attributes.length) {
        throw new Error(`Expected a <${metadataSchema.root}> document with no root attributes.`);
    }
    return readNativeFields(root, metadataSchema.fields);
}

function readNativeFields(parent, fields) {
    const values = {};
    let previousIndex = -1;
    for (const node of parent.childNodes) {
        if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) continue;
        if (node.nodeType !== Node.ELEMENT_NODE) throw new Error("The metadata document may only contain schema fields.");
        const index = fields.findIndex(field => field.name === node.tagName);
        if (index < 0 || node.namespaceURI || node.attributes.length) throw new Error(`Unexpected or invalid field <${node.tagName}>.`);
        const field = fields[index];
        if (Object.hasOwn(values, field.name) || index < previousIndex) throw new Error("Each schema field may appear once and in schema order.");
        if (Array.isArray(field.fields)) {
            values[field.name] = readNativeFields(node, field.fields);
        } else {
            if (node.children.length) throw new Error(`Unexpected or invalid field <${node.tagName}>.`);
            const value = node.textContent;
            if (value && field.type === "select" && !field.allowCustom && !(field.options ?? []).some(option => (typeof option === "string" ? option : option.value) === value)) {
                throw new Error(`Unsupported value for ${field.label}: ${value}`);
            }
            if (value && ["number", "date", "email"].includes(field.type)) {
                const input = document.createElement("input");
                input.type = field.type;
                if (field.type === "number") input.step = field.step ?? "any";
                input.value = value;
                if (!input.value || !input.validity.valid) throw new Error(`Invalid value for ${field.label}: ${value}`);
            }
            values[field.name] = value;
        }
        previousIndex = index;
    }
    return values;
}
