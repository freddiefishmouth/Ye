
const form = document.getElementById("metadata-form");

// Field controls are derived from schema.js; do not hard-code field IDs here.
function buildForm() {
    const fieldsContainer = document.createElement("div");
    fieldsContainer.className = "form-fields";
    appendFields(metadataSchema.fields, fieldsContainer);

    const sidePanel = document.createElement("aside");
    sidePanel.className = "side-panel";
    sidePanel.setAttribute("aria-label", "XML actions and preview");
    const panelTitle = document.createElement("h2");
    panelTitle.className = "side-panel-title";
    panelTitle.textContent = "Control panel";

    const sourceSection = document.createElement("section");
    sourceSection.className = "panel-section";
    const sourceHeading = document.createElement("h3");
    sourceHeading.textContent = "Source XML";

    const fileNameLabel = document.createElement("label");
    fileNameLabel.className = "input-label";
    fileNameLabel.htmlFor = "xml-file-name";
    fileNameLabel.textContent = "File name";

    const fileNameInput = document.createElement("input");
    fileNameInput.id = "xml-file-name";
    fileNameInput.type = "text";
    fileNameInput.value = "metadata.xml";
    fileNameInput.spellcheck = false;

    // The file input stays hidden so the visible button can match the other actions.
    const actions = document.createElement("div");
    actions.className = "form-actions";

    const loadInput = document.createElement("input");
    loadInput.id = "xml-file";
    loadInput.type = "file";
    loadInput.accept = ".xml,application/xml,text/xml";
    loadInput.hidden = true;

    const loadButton = document.createElement("button");
    loadButton.type = "button";
    loadButton.textContent = "Load";
    loadButton.addEventListener("click", () => loadInput.click());

    const generateButton = document.createElement("button");
    generateButton.type = "submit";
    generateButton.formNoValidate = true;
    generateButton.textContent = "Save";

    const transformationLabel = document.createElement("label");
    transformationLabel.className = "input-label";
    transformationLabel.htmlFor = "transformation";
    transformationLabel.textContent = "Output format";

    const transformationSelect = document.createElement("select");
    transformationSelect.id = "transformation";
    transformationSelect.name = "transformation";

    // Keep option values aligned with keys exported from transformations.js.
    Object.entries(transformations).forEach(([name, transformation]) => {
        const option = document.createElement("option");
        option.value = name;
        option.textContent = transformation.label;
        transformationSelect.appendChild(option);
    });

    const transformedButton = document.createElement("button");
    transformedButton.type = "button";
    transformedButton.textContent = "Generate transformed XML";
    transformedButton.addEventListener("click", generateTransformedXml);

    const importTransformedInput = document.createElement("input");
    importTransformedInput.type = "file";
    importTransformedInput.accept = ".xml,application/xml,text/xml";
    importTransformedInput.hidden = true;
    const importTransformedButton = document.createElement("button");
    importTransformedButton.type = "button";
    importTransformedButton.textContent = "Load transformed XML";
    importTransformedButton.addEventListener("click", () => importTransformedInput.click());
    importTransformedInput.addEventListener("change", () => loadTransformedXml(importTransformedInput));

    const htmlButton = document.createElement("button");
    htmlButton.type = "button";
    htmlButton.textContent = "Generate HTML metadata document";
    htmlButton.addEventListener("click", generateHtmlMetadataDocument);

    actions.append(loadButton, generateButton);
    sourceSection.append(sourceHeading, fileNameLabel, fileNameInput, loadInput, actions);

    const transformationSection = document.createElement("section");
    transformationSection.className = "panel-section";
    const transformationHeading = document.createElement("h3");
    transformationHeading.textContent = "Transformed XML";
    transformationSection.append(transformationHeading, transformationLabel, transformationSelect, transformedButton, importTransformedInput, importTransformedButton);

    const htmlSection = document.createElement("section");
    htmlSection.className = "panel-section";
    const htmlHeading = document.createElement("h3");
    htmlHeading.textContent = "HTML document";
    htmlSection.append(htmlHeading, htmlButton);

    // role=status announces load errors and successes without moving focus.
    const status = document.createElement("p");
    status.id = "xml-load-status";
    status.className = "load-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    sourceSection.appendChild(status);

    const completion = document.createElement("div");
    completion.className = "completion-indicator";
    const completionLabel = document.createElement("span");
    completionLabel.id = "completion-label";
    completionLabel.textContent = "Fields completed";
    const completionProgress = document.createElement("progress");
    completionProgress.id = "completion-progress";
    completionProgress.setAttribute("aria-labelledby", "completion-label");
    const completionText = document.createElement("span");
    completionText.id = "completion-text";
    completion.append(completionLabel, completionProgress, completionText);

    const previewHeader = document.createElement("div");
    previewHeader.className = "preview-header";
    const previewLabel = document.createElement("label");
    previewLabel.className = "input-label";
    previewLabel.htmlFor = "xml-preview";
    previewLabel.textContent = "Transformed XML preview";

    const copyPreviewButton = document.createElement("button");
    copyPreviewButton.type = "button";
    copyPreviewButton.className = "copy-preview-button";
    copyPreviewButton.textContent = "Copy XML";
    copyPreviewButton.addEventListener("click", copyXmlPreview);
    previewHeader.append(previewLabel, copyPreviewButton);

    const preview = document.createElement("pre");
    preview.id = "xml-preview";
    preview.className = "xml-preview";
    preview.setAttribute("aria-live", "polite");
    sidePanel.append(
        panelTitle,
        completion,
        sourceSection,
        htmlSection,
        transformationSection,
        previewHeader,
        preview
    );

    form.append(fieldsContainer, sidePanel);

    loadInput.addEventListener("change", () => loadXmlFile(loadInput));
    // Programmatic value changes (XML load) call updatePanelState directly.
    form.addEventListener("input", updatePanelState);
    transformationSelect.addEventListener("change", updateXmlPreview);
}

function isGroup(field) {
    return Array.isArray(field.fields);
}

function getFieldId(path) {
    return path.join("-");
}

function appendFields(fields, container, parentPath = []) {
    fields.forEach((field) => {
        const path = [...parentPath, field.name];

        if (isGroup(field)) {
            const group = document.createElement("fieldset");
            const legend = document.createElement("legend");
            legend.textContent = field.label;
            group.appendChild(legend);
            appendFields(field.fields, group, path);
            container.appendChild(group);
            return;
        }

        const label = document.createElement("label");
        label.className = "input-label";
        label.htmlFor = getFieldId(path);
        label.textContent = field.label;
        if (field.required) {
            const marker = document.createElement("span");
            marker.className = "required-marker";
            marker.setAttribute("aria-hidden", "true");
            marker.textContent = " *";
            label.appendChild(marker);
        }

        const input = document.createElement(
            field.type === "textarea" || (field.type === "select" && !field.allowCustom) ? field.type : "input"
        );
        let suggestions;
        if (field.type === "textarea") {
            input.rows = 6;
        } else if (field.type === "select" && field.allowCustom) {
            input.type = "text";
            suggestions = document.createElement("datalist");
            suggestions.id = `${getFieldId(path)}-options`;
            input.setAttribute("list", suggestions.id);
            (field.options ?? []).forEach((option) => {
                const entry = document.createElement("option");
                entry.value = typeof option === "string" ? option : option.value;
                entry.label = typeof option === "string" ? option : option.label ?? option.value;
                suggestions.appendChild(entry);
            });
        } else if (field.type === "select") {
            const placeholder = document.createElement("option");
            placeholder.value = "";
            placeholder.textContent = field.placeholder ?? "Select an option";
            input.appendChild(placeholder);

            (field.options ?? []).forEach((option) => {
                const optionElement = document.createElement("option");
                optionElement.value = typeof option === "string" ? option : option.value;
                optionElement.textContent = typeof option === "string"
                    ? option
                    : option.label ?? option.value;
                input.appendChild(optionElement);
            });
        } else {
            input.type = field.type;
            if (field.type === "number") input.step = field.step ?? "any";
        }

        input.id = getFieldId(path);
        input.name = path.join(".");
        input.required = field.required ?? false;

        const validationMessage = document.createElement("span");
        validationMessage.id = `${input.id}-validation`;
        validationMessage.className = "field-validation";
        validationMessage.hidden = true;
        const descriptions = [];
        let hint;
        if (field.hint) {
            hint = document.createElement("span");
            hint.id = `${input.id}-hint`;
            hint.className = "field-hint";
            hint.textContent = field.hint;
            descriptions.push(hint.id);
        }
        descriptions.push(validationMessage.id);
        input.setAttribute("aria-describedby", descriptions.join(" "));
        input.addEventListener("input", () => updateFieldValidity(input));
        input.addEventListener("change", () => updateFieldValidity(input));
        input.addEventListener("blur", () => updateFieldValidity(input));

        container.appendChild(label);
        if (hint) container.appendChild(hint);
        container.append(input, validationMessage);
        if (suggestions) container.appendChild(suggestions);
    });
}

function getLeafFieldPaths(fields, parentPath = []) {
    return fields.flatMap((field) => {
        const path = [...parentPath, field.name];
        return isGroup(field) ? getLeafFieldPaths(field.fields, path) : [path];
    });
}

function updateCompletionIndicator() {
    const fieldPaths = getLeafFieldPaths(metadataSchema.fields);
    const completedFields = fieldPaths.filter((path) => (
        document.getElementById(getFieldId(path)).value.trim() !== ""
    )).length;
    const totalFields = fieldPaths.length;
    const progress = document.getElementById("completion-progress");

    progress.max = totalFields;
    progress.value = completedFields;
    document.getElementById("completion-text").textContent =
        `${completedFields} of ${totalFields} fields completed`;
}

function updatePanelState() {
    updateXmlPreview();
    updateCompletionIndicator();
}

function updateFieldValidity(input) {
    const validationMessage = document.getElementById(`${input.id}-validation`);
    const isValid = input.checkValidity();

    input.classList.toggle("is-invalid", !isValid);
    validationMessage.hidden = isValid;
    validationMessage.textContent = isValid ? "" : input.validationMessage;
}

function updateFormValidation() {
    getLeafFieldPaths(metadataSchema.fields).forEach((path) => {
        updateFieldValidity(document.getElementById(getFieldId(path)));
    });
}

function setLoadStatus(message, isError = false) {
    const status = document.getElementById("xml-load-status");
    status.textContent = message;
    status.classList.toggle("is-error", isError);
}

function validateXml(xmlText) {
    // XML parse failures are returned as a parsererror document, not thrown.
    const xmlDoc = new DOMParser().parseFromString(xmlText, "application/xml");
    const parseError = xmlDoc.querySelector("parsererror");

    if (parseError) {
        throw new Error("The selected file is not valid XML.");
    }

    const root = xmlDoc.documentElement;

    if (root.tagName !== metadataSchema.root || root.attributes.length > 0) {
        throw new Error(`Expected a <${metadataSchema.root}> document with no root attributes.`);
    }

    // Validate into a separate map so a rejected file cannot partially update the form.
    return readSchemaFields(root, metadataSchema.fields);
}

function readSchemaFields(parent, fields) {
    const fieldsByName = new Map(fields.map((field) => [field.name, field]));
    const values = {};
    let previousFieldIndex = -1;

    for (const node of parent.childNodes) {
        if (node.nodeType === Node.TEXT_NODE && node.textContent.trim() === "") {
            continue;
        }

        if (node.nodeType !== Node.ELEMENT_NODE) {
            throw new Error("The metadata document may only contain schema fields.");
        }

        const field = fieldsByName.get(node.tagName);
        const fieldIndex = fields.indexOf(field);

        if (!field || node.attributes.length > 0) {
            throw new Error(`Unexpected or invalid field <${node.tagName}>.`);
        }

        if (Object.hasOwn(values, field.name) || fieldIndex < previousFieldIndex) {
            throw new Error("Each schema field may appear once and in schema order.");
        }

        if (isGroup(field)) {
            values[field.name] = readSchemaFields(node, field.fields);
        } else if (node.children.length > 0) {
            throw new Error(`Unexpected or invalid field <${node.tagName}>.`);
        } else {
            values[field.name] = node.textContent;
        }

        previousFieldIndex = fieldIndex;
    }

    return values;
}

async function loadXmlFile(fileInput) {
    const [file] = fileInput.files;

    if (!file) {
        return;
    }

    try {
        const values = validateXml(await file.text());

        // Missing optional elements become empty controls.
        setFormValues(metadataSchema.fields, values);
        updateFormValidation();
        document.getElementById("xml-file-name").value = file.name;

        setLoadStatus(`Loaded ${file.name}.`);
        updatePanelState();
    } catch (error) {
        setLoadStatus(error.message, true);
    } finally {
        fileInput.value = "";
    }
}

async function loadTransformedXml(fileInput) {
    const file = fileInput.files[0];
    if (!file) return;

    try {
        const transformation = transformations[document.getElementById("transformation").value];
        if (!transformation.reverse) {
            throw new Error(`Import is not available for ${transformation.label}.`);
        }
        const xml = new DOMParser().parseFromString(await file.text(), "application/xml");
        if (xml.querySelector("parsererror")) throw new Error("The selected file is not valid XML.");
        const values = transformation.reverse(xml);
        const changed = getImportChanges(metadataSchema.fields, values);
        if (!changed.length) {
            setLoadStatus("No mapped fields would change.");
            return;
        }
        if (!window.confirm(`Import ${file.name}? The following fields will change:\n\n${changed.join("\n")}\n\nFields absent from the transformed format will be preserved.`)) return;
        setFormValues(metadataSchema.fields, values, [], true);
        updateFormValidation();
        updatePanelState();
        document.getElementById("xml-file-name").value = file.name;
        setLoadStatus(`Imported ${file.name}. Fields absent from this format were preserved; review before saving.`);
    } catch (error) {
        setLoadStatus(error.message, true);
    } finally {
        fileInput.value = "";
    }
}

function getImportChanges(fields, values, parentPath = []) {
    return fields.flatMap((field) => {
        if (!Object.hasOwn(values, field.name)) return [];
        const path = [...parentPath, field.name];
        const value = values[field.name];
        if (isGroup(field)) return getImportChanges(field.fields, value ?? {}, path);
        const input = document.getElementById(getFieldId(path));
        if (input.tagName === "SELECT" && value && ![...input.options].some(option => option.value === value)) {
            throw new Error(`Unsupported value for ${field.label}: ${value}`);
        }
        if (["date", "number"].includes(input.type) && value) {
            const probe = input.cloneNode();
            probe.value = value;
            if (!probe.value || !probe.validity.valid) throw new Error(`Invalid value for ${field.label}: ${value}`);
        }
        const current = input.value;
        return current !== (value ?? "") ? [`${path.join(" → ")}: ${current || "(empty)"} → ${value || "(empty)"}`] : [];
    });
}

function setFormValues(fields, values, parentPath = [], preserveMissing = false) {
    fields.forEach((field) => {
        if (preserveMissing && !Object.hasOwn(values, field.name)) return;
        const path = [...parentPath, field.name];
        const value = values[field.name];

        if (isGroup(field)) {
            setFormValues(field.fields, value ?? {}, path, preserveMissing);
            return;
        }

        document.getElementById(getFieldId(path)).value = value ?? "";
    });
}

// Source-schema XML used by the standard XML download.
function generateXml() {
    const xmlDoc = document.implementation.createDocument(
        "",
        metadataSchema.root,
        null
    );

    const root = xmlDoc.documentElement;

    appendSchemaXml(metadataSchema.fields, root);

    return new XMLSerializer().serializeToString(xmlDoc);
}

function appendSchemaXml(fields, parent, parentPath = []) {
    fields.forEach((field) => {
        const path = [...parentPath, field.name];
        const element = parent.ownerDocument.createElement(field.name);

        if (isGroup(field)) {
            appendSchemaXml(field.fields, element, path);
        } else {
            element.textContent = document.getElementById(getFieldId(path)).value;
        }

        parent.appendChild(element);
    });
}

function getFormMetadata() {
    // Transformation functions receive the same nested shape as schema.js.
    return getMetadataValues(metadataSchema.fields);
}

function getMetadataValues(fields, parentPath = []) {
    return Object.fromEntries(fields.map((field) => {
        const path = [...parentPath, field.name];
        const value = isGroup(field)
            ? getMetadataValues(field.fields, path)
            : document.getElementById(getFieldId(path)).value;

        return [field.name, value];
    }));
}

function objectToXml(value, element, namespaces = {}) {
    // $attributes, $text, and $namespaces configure the current element.
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
        const currentNamespaces = { ...namespaces };

        if (value.$namespaces !== undefined) {
            if (value.$namespaces === null || typeof value.$namespaces !== "object" || Array.isArray(value.$namespaces)) {
                throw new Error("$namespaces must be an object containing namespace prefixes and URIs.");
            }

            Object.entries(value.$namespaces).forEach(([prefix, uri]) => {
                if (!/^[A-Za-z_][\w.-]*$/.test(prefix) || typeof uri !== "string" || !uri) {
                    throw new Error("Each namespace needs a valid prefix and a non-empty URI.");
                }

                currentNamespaces[prefix] = uri;
                element.setAttributeNS("http://www.w3.org/2000/xmlns/", `xmlns:${prefix}`, uri);
            });
        }

        if (value.$attributes !== undefined) {
            if (value.$attributes === null || typeof value.$attributes !== "object" || Array.isArray(value.$attributes)) {
                throw new Error("$attributes must be an object containing attribute names and values.");
            }

            Object.entries(value.$attributes).forEach(([name, attributeValue]) => {
                element.setAttribute(name, attributeValue ?? "");
            });
        }

        if (value.$text !== undefined) {
            if (value.$text !== null && typeof value.$text === "object") {
                throw new Error("$text must be a text value.");
            }

            element.textContent = value.$text ?? "";
        }

        Object.entries(value).forEach(([name, childValue]) => {
            if (name === "$attributes" || name === "$text" || name === "$namespaces") {
                return;
            }

            const childValues = Array.isArray(childValue) ? childValue : [childValue];

            childValues.forEach((value) => {
                const child = createXmlElement(element.ownerDocument, name, currentNamespaces);
                objectToXml(value, child, currentNamespaces);
                element.appendChild(child);
            });
        });
        return;
    }

    element.textContent = value ?? "";
}

function createXmlElement(xmlDocument, name, namespaces) {
    const separatorIndex = name.indexOf(":");

    if (separatorIndex === -1) {
        return xmlDocument.createElement(name);
    }

    const prefix = name.slice(0, separatorIndex);
    const namespaceUri = namespaces[prefix];

    if (!namespaceUri) {
        throw new Error(`The ${prefix}: namespace must be declared with $namespaces.`);
    }

    return xmlDocument.createElementNS(namespaceUri, name);
}

function generateTransformedXml() {
    // Non-submit actions must trigger native required-field validation themselves.
    updateFormValidation();
    if (!form.reportValidity()) {
        return;
    }

    downloadXml(createTransformedXml());
}

async function generateHtmlMetadataDocument() {
    updateFormValidation();
    if (!form.reportValidity()) {
        return;
    }

    if (location.protocol === "file:") {
        setLoadStatus("HTML export needs a local web server to load metadata-template.html. See README.md for setup.", true);
        return;
    }

    try {
        const response = await fetch("./metadata-template.html");
        if (!response.ok) {
            throw new Error("The HTML template could not be loaded.");
        }

        const template = await response.text();
        const html = fillHtmlTemplate(template, getFormMetadata());
        downloadFile(html, "text/html", "metadata.html");
        setLoadStatus("Generated metadata.html.");
    } catch (error) {
        setLoadStatus(error.message, true);
    }
}

function fillHtmlTemplate(template, metadata) {
    return template.replace(/\{\{\s*([\w-]+(?:\.[\w-]+)*)\s*\}\}/g, (placeholder, path) => {
        const value = path.split(".").reduce((currentValue, name) => currentValue?.[name], metadata);
        return escapeHtml(value ?? "");
    });
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;"
    })[character]);
}

function createTransformedXml() {
    // A transformation must return an object with exactly one root-element key.
    const transformation = transformations[document.getElementById("transformation").value];
    const transformedMetadata = transformation.transform(getFormMetadata());
    const [rootName, rootValue] = Object.entries(transformedMetadata)[0];
    const rootNamespaces = rootValue?.$namespaces ?? {};
    const xmlDoc = document.implementation.createDocument("", "placeholder", null);
    const root = createXmlElement(xmlDoc, rootName, rootNamespaces);

    xmlDoc.replaceChild(root, xmlDoc.documentElement);
    objectToXml(rootValue, root, rootNamespaces);
    return prettyPrintXml(new XMLSerializer().serializeToString(xmlDoc));
}

function updateXmlPreview() {
    const preview = document.getElementById("xml-preview");
    const xml = createTransformedXml();

    preview.replaceChildren();
    xml.split(/(<[^>]+>)/g).forEach((token) => {
        if (!token) {
            return;
        }

        if (token.startsWith("<") && token.endsWith(">")) {
            appendHighlightedXmlTag(preview, token);
            return;
        }

        appendXmlToken(preview, "xml-text", token);
    });
}

async function copyXmlPreview() {
    try {
        const xml = createTransformedXml();

        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(xml);
        } else {
            const clipboardInput = document.createElement("textarea");
            clipboardInput.value = xml;
            clipboardInput.style.position = "fixed";
            clipboardInput.style.opacity = "0";
            document.body.appendChild(clipboardInput);
            clipboardInput.select();
            document.execCommand("copy");
            clipboardInput.remove();
        }

        setLoadStatus("Copied transformed XML.");
    } catch (error) {
        setLoadStatus("Could not copy the transformed XML.", true);
    }
}

function appendHighlightedXmlTag(preview, tag) {
    const match = tag.match(/^<(\/)?([\w:-]+)([\s\S]*?)(\/?)>$/);

    if (!match) {
        appendXmlToken(preview, "xml-punctuation", tag);
        return;
    }

    const [, closingSlash, name, attributeText, selfClosingSlash] = match;
    appendXmlToken(preview, "xml-punctuation", "<");
    if (closingSlash) {
        appendXmlToken(preview, "xml-punctuation", "/");
    }
    appendXmlToken(preview, "xml-tag-name", name);

    let position = 0;
    const attributePattern = /([\s]+)([\w:-]+)(?:=("[^"]*"|'[^']*'))?/g;
    let attributeMatch;

    while ((attributeMatch = attributePattern.exec(attributeText))) {
        appendXmlToken(preview, "xml-punctuation", attributeText.slice(position, attributeMatch.index));
        appendXmlToken(preview, "xml-punctuation", attributeMatch[1]);
        appendXmlToken(preview, "xml-attribute-name", attributeMatch[2]);

        if (attributeMatch[3]) {
            appendXmlToken(preview, "xml-punctuation", "=");
            appendXmlToken(preview, "xml-attribute-value", attributeMatch[3]);
        }

        position = attributePattern.lastIndex;
    }

    appendXmlToken(preview, "xml-punctuation", attributeText.slice(position));
    if (selfClosingSlash) {
        appendXmlToken(preview, "xml-punctuation", "/");
    }
    appendXmlToken(preview, "xml-punctuation", ">");
}

function appendXmlToken(preview, className, text) {
    const token = document.createElement("span");
    token.className = className;
    token.textContent = text;
    preview.appendChild(token);
}

function prettyPrintXml(xml) {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    function indent(element, depth) {
        const children = [...element.childNodes];
        if (!children.length || children.some(node => node.nodeType !== Node.ELEMENT_NODE)) return;
        children.forEach(child => {
            element.insertBefore(doc.createTextNode(`\n${"  ".repeat(depth + 1)}`), child);
            indent(child, depth + 1);
        });
        element.appendChild(doc.createTextNode(`\n${"  ".repeat(depth)}`));
    }
    indent(doc.documentElement, 0);
    return new XMLSerializer().serializeToString(doc);
}

// Add the declaration only to XML downloads, not HTML documents.
function downloadXml(xml) {
    const xmlString =
        `<?xml version="1.0" encoding="UTF-8"?>\n${xml}`;

    downloadFile(xmlString, "application/xml", getXmlFileName());
}

function getXmlFileName() {
    const input = document.getElementById("xml-file-name");
    const fileName = input.value.trim() || "metadata.xml";
    const xmlFileName = fileName.toLowerCase().endsWith(".xml")
        ? fileName
        : `${fileName}.xml`;

    input.value = xmlFileName;
    return xmlFileName;
}

function downloadFile(contents, type, filename) {
    // The object URL is local to this download and can be released immediately afterward.
    const blob = new Blob(
        [contents],
        { type }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;
    link.click();

    URL.revokeObjectURL(url);
}

// The regular submit action exports the source schema.
form.addEventListener("submit", (event) => {
    event.preventDefault();
    updateFormValidation();

    const invalid = getLeafFieldPaths(metadataSchema.fields)
        .map(path => document.getElementById(getFieldId(path)))
        .find(input => !input.validity.valid && !input.validity.valueMissing);
    if (invalid) {
        invalid.reportValidity();
        return;
    }

    const xml = generateXml();
    const formattedXml = prettyPrintXml(xml);

    downloadXml(formattedXml);
    setLoadStatus("Source XML saved. Missing required fields are marked in the form.");
});

buildForm();
updatePanelState();

if (location.hash === "#catalogue-import") {
    try {
        const transfer = sessionStorage.getItem("metaflux-editor-handoff");
        sessionStorage.removeItem("metaflux-editor-handoff");
        if (!transfer) throw new Error("No catalogue record was available to load.");
        const { name, xml } = JSON.parse(transfer);
        if (typeof name !== "string" || typeof xml !== "string") throw new Error("The catalogue record could not be read.");
        const values = validateXml(xml);
        getImportChanges(metadataSchema.fields, values);
        setFormValues(metadataSchema.fields, values);
        updateFormValidation();
        updatePanelState();
        document.getElementById("xml-file-name").value = name;
        setLoadStatus(`Loaded ${name} from the catalogue.`);
    } catch (error) {
        setLoadStatus(`Could not load the catalogue record: ${error.message}`, true);
    }
    history.replaceState(null, "", location.pathname + location.search);
}
