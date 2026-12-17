const coordinateReferenceSystems = [
    {
        value: "EPSG:4326",
        label: "WGS 84 (EPSG:4326)",
        fullName: "WGS 84"
    },
    {
        value: "EPSG:3857",
        label: "WGS 84 / Pseudo-Mercator (EPSG:3857)",
        fullName: "WGS 84 / Pseudo-Mercator"
    },
    {
        value: "EPSG:28355",
        label: "GDA94 / MGA zone 55 (EPSG:28355)",
        fullName: "GDA94 / MGA zone 55"
    },
    {
        value: "EPSG:7844",
        label: "GDA2020 (EPSG:7844)",
        fullName: "GDA2020"
    }
];

const metadataSchema = {
    root: "geospatial-metadata",

    fields: [
        {
            name: "identification",
            label: "Identification",
            fields: [
                {
                    name: "metadata-identifier",
                    label: "Metadata identifier",
                    hint: "A unique identifier for this metadata record.",
                    type: "text",
                    required: true
                },
                {
                    name: "title",
                    label: "Title",
                    type: "text",
                    required: true
                },
                {
                    name: "abstract",
                    label: "Abstract",
                    type: "textarea",
                    required: true
                },
                {
                    name: "resource-type",
                    label: "Resource type",
                    type: "select",
                    options: ["Dataset", "Map service", "Imagery", "Elevation model"],
                    required: true
                },
                {
                    name: "topic-category",
                    label: "Topic category",
                    type: "select",
                    options: ["Environment", "Elevation", "Imagery", "Inland waters", "Location", "Planning and cadastre", "Transportation"],
                    required: true
                },
                {
                    name: "theme-keyword",
                    label: "Theme keyword",
                    type: "text",
                    required: false
                },
                {
                    name: "place-name",
                    label: "Place name",
                    type: "text",
                    required: false
                },
                {
                    name: "publication-date",
                    label: "Publication date",
                    type: "date",
                    required: false
                }
            ]
        },
        {
            name: "spatial",
            label: "Spatial coverage",
            fields: [
                {
                    name: "coordinate-reference-system",
                    label: "Coordinate reference system",
                    hint: "The coordinate reference system used by the resource.",
                    type: "select",
                    options: coordinateReferenceSystems,
                    allowCustom: true,
                    required: true
                },
                {
                    name: "west-bound-longitude",
                    label: "West bound longitude",
                    type: "number",
                    required: true
                },
                {
                    name: "east-bound-longitude",
                    label: "East bound longitude",
                    type: "number",
                    required: true
                },
                {
                    name: "south-bound-latitude",
                    label: "South bound latitude",
                    type: "number",
                    required: true
                },
                {
                    name: "north-bound-latitude",
                    label: "North bound latitude",
                    type: "number",
                    required: true
                }
            ]
        },
        {
            name: "temporal",
            label: "Temporal coverage",
            fields: [
                {
                    name: "start-date",
                    label: "Start date",
                    type: "date",
                    required: false
                },
                {
                    name: "end-date",
                    label: "End date",
                    type: "date",
                    required: false
                }
            ]
        },
        {
            name: "quality",
            label: "Data quality",
            fields: [
                {
                    name: "horizontal-accuracy",
                    label: "Horizontal accuracy",
                    type: "number",
                    required: false
                },
                {
                    name: "accuracy-unit",
                    label: "Accuracy unit",
                    type: "select",
                    options: ["metres", "feet"],
                    required: false
                },
                {
                    name: "lineage",
                    label: "Lineage statement",
                    type: "textarea",
                    required: false
                }
            ]
        },
        {
            name: "contact",
            label: "Contact",
            fields: [
                {
                    name: "organisation",
                    label: "Organisation",
                    type: "text",
                    required: true
                },
                {
                    name: "role",
                    label: "Role",
                    type: "select",
                    options: ["Custodian", "Publisher", "Distributor", "Point of contact"],
                    required: true
                },
                {
                    name: "email",
                    label: "Email",
                    type: "email",
                    required: true
                },
                {
                    name: "resource-provider",
                    label: "Resource provider organisation",
                    type: "text",
                    required: false
                },
                {
                    name: "custodian",
                    label: "Custodian organisation",
                    type: "text",
                    required: false
                }
            ]
        }
    ]
};
