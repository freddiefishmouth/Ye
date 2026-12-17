# Metaflux developer guide

Metaflux is a browser-only metadata editor. It builds a form from a JavaScript schema, loads and validates source XML, and exports source XML, transformed XML, or a templated HTML document.

## Run locally

The editor and catalogue can be opened directly. HTML export requires a local web server to load its editable template. From this folder, run `python3 -m http.server 8765`, then open `http://localhost:8765/`.


## Project files

| File | Purpose |
| --- | --- |
| `index.html` | Application shell. |
| `index.js` | Form rendering, validation, XML/HTML export, preview, and panel UI. |
| `catalogue.html`, `catalogue.js`, `catalogue.css` | Local folder-based metadata catalogue. |
| `build_catalogue_manifest.js` | Generates the list of project XML files for the Pages build. |
| `.gitlab-ci.yml` | Builds and publishes the static site on GitLab Pages. |
| `schema.js` | Source metadata schema. |
| `xml-validation.js` | Shared XML validation and file-size limits. |
| `transformations.js` | Named transformed XML formats. |
| `metadata-template.html` | Editable template for HTML export. |
| `style.css` | Application styling. |

## Project records on GitLab Pages

The catalogue's **Load project records** button reads `metadata/manifest.json` by default. Put native XML files in `metadata` (subfolders are supported). The GitLab Pages job copies that folder into the published site and generates its manifest automatically on each default-branch build; no Python or manual manifest update is needed for deployment. The checked-in manifest remains useful for local serving, and can be refreshed with `node build_catalogue_manifest.js metadata`.

To use a different folder, change `PROJECT_MANIFEST` in `catalogue.js` and update the folder paths in `.gitlab-ci.yml`. Project records require HTTP(S); when opening the page directly from disk, use the local folder picker instead. Anyone who can access the published Pages site can access its published XML files.

## Define source metadata

Edit `metadataSchema` in `schema.js`. The root name is used for source XML. A field with `fields` is a group and becomes both a `<fieldset>` in the UI and a nested XML element.

```js
{
    name: "spatial",
    label: "Spatial coverage",
    fields: [
        {
            name: "coordinate-reference-system",
            label: "Coordinate reference system",
            type: "select",
            options: ["EPSG:4326", "EPSG:7844"],
            required: true
        }
    ]
}
```

The example produces:

```xml
<spatial>
  <coordinate-reference-system>EPSG:4326</coordinate-reference-system>
</spatial>
```

Supported leaf field types include `text`, `textarea`, `email`, `number`, `date`, and `select`. Standard browser validation applies to the input type and `required` flag.

Add an optional `hint` string to a leaf field to display guidance beneath its label. Required fields display a red asterisk.

### Dropdown fields

Set `type` to `select` and provide `options`. Options may be strings or `{ value, label }` objects.

```js
{
    name: "topic-category",
    label: "Topic category",
    type: "select",
    options: ["Environment", "Imagery"],
    required: true
}
```

The form IDs are derived from the nested field path. Transformation input is a nested object with the same structure as the schema. Hyphenated field names must use bracket notation, for example `metadata.spatial["west-bound-longitude"]`.

### Canonical values and output labels

`coordinateReferenceSystems` in `schema.js` keeps a canonical EPSG code alongside its user-facing label and full CRS name. The form stores the `value` (for example `EPSG:4326`), while transformations can import the same list and map that value to `fullName` when a target schema needs it.

Set `allowCustom: true` on a select field to offer its options as suggestions while allowing free text. Unknown CRS values are passed through unchanged; add an entry to `coordinateReferenceSystems` if a target needs a different full name.

## Source XML rules

The loader accepts only XML that matches the schema structure:

- root name must match `metadataSchema.root`;
- elements must be in schema order, with no duplicates or undeclared fields;
- fields may not have attributes or nested children unless they are schema groups;
- required leaf fields may be missing or empty in a draft; the catalog marks those records incomplete.

Optional source fields that are missing from loaded XML become empty controls. The source XML exporter emits every schema field, including optional empty fields.

XML imports are limited to 2 MiB per file and reject document type declarations. Catalog loads are limited to 1,000 XML files; the project manifest is limited to 256 KiB. The editor and catalog share the same native XML validation, including supported select values and non-empty input types.

## Create transformed XML

The control panel can also import transformed XML using a transformation's optional `reverse(xmlDocument)` function. It must return an object shaped like the source schema and throw on an incompatible document. Omit keys for fields that the format does not map; omitted fields retain their current values. The user reviews and confirms mapped changes before they are applied. The geospatial catalog example includes a reverse mapping; the ISO example does not.

Both transformations are examples, not validated implementations of a target schema. The catalog namespace is a placeholder, and the ISO-style mapping requires validation and adaptation for the destination's ISO 19139 profile. See the [ISO/TC 211 schema catalogue](https://schemas.isotc211.org/) for official schemas.

Each entry in `transformations.js` appears in the output-format selector. A transformation receives the nested form object and must return an object with exactly one root element key.

```js
transform: metadata => ({
    record: {
        title: metadata.identification.title
    }
})
```

Nested objects become nested XML elements.

### Attributes and direct text

Use `$attributes` for XML attributes and `$text` for direct element content:

```js
accuracy: {
    $attributes: { unit: metadata.quality["accuracy-unit"] },
    $text: metadata.quality["horizontal-accuracy"]
}
```

This produces:

```xml
<accuracy unit="metres">1</accuracy>
```

### Repeated elements

Use an array to create repeated sibling elements:

```js
keyword: [
    metadata.identification["theme-keyword"],
    metadata.identification["place-name"]
]
```

This produces one `<keyword>` element for each value.

For repeated elements with different nested values, return an array of objects. The catalog transformation maps the optional resource-provider and custodian organisations to separate `geo:responsibleParty` elements, omitting entries whose organisation is empty.

`$attributes` and `$text` are reserved keys; do not use either as an XML element name in a transformation.

### Namespaced elements

Declare namespace prefixes with `$namespaces` before using them in element names. The URI must be the one required by the target format.

```js
"geo:dataset": {
    $namespaces: {
        geo: "https://example.org/geospatial/catalog/1.0"
    },
    "geo:spatialCoverage": metadata.spatial["coordinate-reference-system"]
}
```

This produces a namespace declaration on `<geo:dataset>` and a valid namespaced child element. `$namespaces` is also reserved.

## Edit the HTML export

`metadata-template.html` controls both the layout and the included fields. Use placeholders in the form `{{group.field}}`:

```html
<h1>{{identification.title}}</h1>
<dd>{{spatial.coordinate-reference-system}}</dd>
```

Only placeholders present in the template are exported. Values are HTML-escaped before insertion, including when a placeholder appears in an attribute value.

## UI behavior

- The completion meter counts non-empty leaf fields.
- The transformed preview updates as fields or output format change.
- Preview syntax highlighting is rendered using DOM text nodes, so metadata cannot execute as HTML.
- The filename field controls the name used by both XML export actions. `.xml` is appended when omitted.
