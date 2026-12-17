const folderInput = document.getElementById("folder-input");
const fileInput = document.getElementById("file-input");
const projectButton = document.getElementById("load-project-records");
// The manifest is generated alongside the XML folder during the Pages build.
const PROJECT_MANIFEST = "./metadata/manifest.json";
const searchInput = document.getElementById("catalogue-search");
const clearSearch = document.getElementById("clear-search");
const results = document.getElementById("catalogue-results");
const status = document.getElementById("catalogue-status");
const errors = document.getElementById("catalogue-errors");
const detail = document.getElementById("record-detail");
const sidebar = document.querySelector(".records-sidebar");
const READ_CONCURRENCY = 8;
let records = [];
let selectedRecord = null;
let loadVersion = 0;
let searchTimer;

function normalizeSearch(value) {
    return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
}

function searchableValues(value) {
    return value && typeof value === "object"
        ? Object.values(value).flatMap(searchableValues)
        : [String(value ?? "")];
}

function searchTerms(query) {
    return (normalizeSearch(query).match(/"[^"]+"|[^\s"]+/g) ?? [])
        .map(term => term.replace(/^"|"$/g, "").trim())
        .filter(Boolean);
}

function missingRequiredFields(fields, values, groups = []) {
    return fields.flatMap(field => {
        const value = values?.[field.name];
        if (field.fields) return missingRequiredFields(field.fields, value, [...groups, field.label]);
        return field.required && !value?.trim() ? [[...groups, field.label].join(" → ")] : [];
    });
}

function readFields(element, fields) {
    return Object.fromEntries(fields.map((field) => {
        const matches = [...element.children].filter(child => child.tagName === field.name && !child.namespaceURI);
        if (matches.length > 1) throw new Error(`Duplicate ${field.name} element`);
        const node = matches[0];
        if (!node) return [field.name, field.fields ? {} : ""];
        if (node.attributes.length || (!field.fields && node.children.length)) throw new Error(`Invalid ${field.name} element`);
        return [field.name, field.fields ? readFields(node, field.fields) : node.textContent];
    }));
}

async function readRecord(file) {
    const xml = await file.text();
    const document = new DOMParser().parseFromString(xml, "application/xml");
    if (document.querySelector("parsererror")) throw new Error("Malformed XML");
    if (document.documentElement.tagName !== metadataSchema.root || document.documentElement.namespaceURI) {
        throw new Error(`Expected <${metadataSchema.root}>`);
    }
    const data = readFields(document.documentElement, metadataSchema.fields);
    const fileName = file.webkitRelativePath || file.name;
    return { fileName, xml, data, missing: missingRequiredFields(metadataSchema.fields, data), searchText: normalizeSearch([fileName, ...searchableValues(data)].join(" ")) };
}

function addFields(container, fields, values) {
    fields.forEach((field) => {
        const value = values?.[field.name];
        if (field.fields) {
            const section = document.createElement("section");
            const heading = document.createElement("h4");
            heading.textContent = field.label;
            const list = document.createElement("dl");
            addFields(list, field.fields, value);
            if (list.children.length) {
                section.append(heading, list);
                container.appendChild(section);
            }
        } else if (value?.trim()) {
            const label = document.createElement("dt");
            const description = document.createElement("dd");
            label.textContent = field.label;
            description.textContent = value;
            container.append(label, description);
        }
    });
}

function render() {
    const terms = searchTerms(searchInput.value);
    const visible = records.filter(record => terms.every(term => record.searchText.includes(term)));
    results.replaceChildren();
    status.textContent = terms.length
        ? `${visible.length} matching ${visible.length === 1 ? "record" : "records"} of ${records.length}`
        : `${records.length} ${records.length === 1 ? "record" : "records"}`;
    if (!visible.length) {
        const empty = document.createElement("p");
        empty.className = "catalogue-empty";
        empty.textContent = records.length ? "No records match all search terms. Try fewer words or clear the search." : "No native metadata records found in this folder.";
        results.appendChild(empty);
        if (!records.includes(selectedRecord)) {
            detail.replaceChildren();
            const message = document.createElement("p");
            message.className = "catalogue-empty";
            message.textContent = "Choose a folder, then select a record to view its metadata.";
            detail.appendChild(message);
        }
        return;
    }
    const fragment = document.createDocumentFragment();
    visible.forEach((record) => {
        const { fileName, data } = record;
        const card = document.createElement("button");
        card.type = "button";
        card.className = "record-button";
        card.setAttribute("aria-pressed", String(record === selectedRecord));
        const type = document.createElement("span");
        type.className = "record-type";
        type.textContent = data.identification?.["resource-type"] || "Metadata record";
        const title = document.createElement("span");
        title.className = "record-title";
        title.textContent = data.identification?.title || "Untitled record";
        const file = document.createElement("span");
        file.className = "record-file";
        file.textContent = fileName;
        card.append(type, title, file);
        if (record.missing.length) {
            const badge = document.createElement("span");
            badge.className = "incomplete-badge";
            badge.textContent = `Incomplete · ${record.missing.length} required missing`;
            card.appendChild(badge);
        }
        card.addEventListener("click", () => {
            selectedRecord = record;
            results.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
            card.setAttribute("aria-pressed", "true");
            renderDetail();
        });
        fragment.appendChild(card);
    });
    results.appendChild(fragment);
}

function renderDetail() {
    detail.replaceChildren();
    if (!selectedRecord) {
        const message = document.createElement("p");
        message.className = "catalogue-empty";
        message.textContent = "Select a record to view its metadata.";
        detail.appendChild(message);
        return;
    }
    const { data, fileName } = selectedRecord;
    const heading = document.createElement("h2");
    heading.textContent = data.identification?.title || "Untitled record";
    const file = document.createElement("p");
    file.className = "record-file";
    file.textContent = fileName;
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "edit-record-button";
    editButton.textContent = "Load in editor";
    editButton.addEventListener("click", () => {
        try {
            sessionStorage.setItem("metaflux-editor-handoff", JSON.stringify({
                name: fileName.split("/").pop(),
                xml: selectedRecord.xml
            }));
            location.href = "index.html#catalogue-import";
        } catch (error) {
            status.textContent = "Could not transfer this record to the editor. Try loading the XML directly in the editor.";
        }
    });
    const fields = document.createElement("div");
    fields.className = "record-fields";
    addFields(fields, metadataSchema.fields, data);
    detail.append(heading, file, editButton);
    if (selectedRecord.missing.length) {
        const notice = document.createElement("section");
        notice.className = "incomplete-notice";
        const label = document.createElement("strong");
        label.textContent = "Incomplete metadata — required fields missing";
        const list = document.createElement("ul");
        selectedRecord.missing.forEach(name => {
            const item = document.createElement("li");
            item.textContent = name;
            list.appendChild(item);
        });
        notice.append(label, list);
        detail.appendChild(notice);
    }
    detail.appendChild(fields);
}

async function loadRecords(files, version) {
    clearTimeout(searchTimer);
    searchInput.disabled = true;
    clearSearch.disabled = true;
    records = [];
    selectedRecord = null;
    results.replaceChildren();
    renderDetail();
    status.textContent = `Reading ${files.length} XML files…`;
    errors.hidden = true;
    errors.replaceChildren();
    const loaded = new Array(files.length);
    let nextIndex = 0;
    let completed = 0;
    async function readNext() {
        while (nextIndex < files.length && version === loadVersion) {
            const index = nextIndex++;
            try {
                loaded[index] = { status: "fulfilled", value: await readRecord(files[index]) };
            } catch (error) {
                loaded[index] = { status: "rejected", reason: error };
            }
            if (version !== loadVersion) return;
            completed++;
            status.textContent = `Reading ${completed} of ${files.length} XML files…`;
            if (completed % 25 === 0) await new Promise(resolve => setTimeout(resolve, 0));
        }
    }
    await Promise.all(Array.from({ length: Math.min(READ_CONCURRENCY, files.length) }, readNext));
    if (version !== loadVersion) return;
    records = loaded.filter(result => result.status === "fulfilled").map(result => result.value);
    records.sort((a, b) => (a.data.identification?.title || a.fileName).localeCompare(b.data.identification?.title || b.fileName));
    selectedRecord = records[0] ?? null;
    const rejected = loaded.map((result, index) => ({ result, file: files[index] })).filter(item => item.result.status === "rejected");
    if (rejected.length) {
        const heading = document.createElement("strong");
        heading.textContent = `${rejected.length} file(s) could not be read:`;
        const list = document.createElement("ul");
        rejected.forEach(({ result, file }) => {
            const item = document.createElement("li");
            item.textContent = `${file.webkitRelativePath || file.name}: ${result.reason.message}`;
            list.appendChild(item);
        });
        errors.append(heading, list);
        errors.hidden = false;
    }
    searchInput.disabled = records.length === 0;
    searchInput.value = "";
    clearSearch.disabled = true;
    render();
    renderDetail();
}

folderInput.addEventListener("change", async () => {
    const files = [...folderInput.files].filter(file => /\.xml$/i.test(file.name));
    const version = ++loadVersion;
    await loadRecords(files, version);
    folderInput.value = "";
});

fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    if (!file) return;
    const version = ++loadVersion;
    await loadRecords([file], version);
    fileInput.value = "";
});

projectButton.addEventListener("click", async () => {
    const version = ++loadVersion;
    projectButton.disabled = true;
    status.textContent = "Loading project record list…";
    try {
        if (location.protocol === "file:") throw new Error("Project records require a web server. See README.md for local setup.");
        const manifestUrl = new URL(PROJECT_MANIFEST, document.baseURI);
        const response = await fetch(manifestUrl);
        if (!response.ok) throw new Error(`Could not load the project manifest (HTTP ${response.status}).`);
        const entries = await response.json();
        if (!Array.isArray(entries) || entries.some(entry => typeof entry !== "string" || !/\.xml$/i.test(entry) || entry.split("/").some(part => !part || part === "." || part === "..") || /[\\?#:]/.test(entry))) {
            throw new Error("The project manifest must contain relative XML file paths.");
        }
        const files = entries.map(entry => ({
            name: entry,
            async text() {
                const fileUrl = new URL(entry.split("/").map(encodeURIComponent).join("/"), manifestUrl);
                const fileResponse = await fetch(fileUrl);
                if (!fileResponse.ok) throw new Error(`HTTP ${fileResponse.status}`);
                return fileResponse.text();
            }
        }));
        if (version === loadVersion) await loadRecords(files, version);
    } catch (error) {
        if (version === loadVersion) status.textContent = `Could not load project records: ${error.message}`;
    } finally {
        projectButton.disabled = false;
    }
});

searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    clearSearch.disabled = !searchInput.value;
    searchTimer = setTimeout(() => {
        sidebar.scrollTop = 0;
        render();
    }, 150);
});
clearSearch.addEventListener("click", () => {
    clearTimeout(searchTimer);
    searchInput.value = "";
    clearSearch.disabled = true;
    sidebar.scrollTop = 0;
    render();
    searchInput.focus();
});
