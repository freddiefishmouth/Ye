function getCrsName(code) {
    return coordinateReferenceSystems.find((crs) => crs.value === code)?.fullName ?? code;
}

function formatCatalogDate(date) {
    if (!date) return "";
    const [year, month, day] = date.split("-");
    return `${day}-${month}-${year} 00:00:00`;
}

function parseCatalogDate(value) {
    if (!value) return "";
    const match = value.match(/^(\d{2})-(\d{2})-(\d{4}) 00:00:00$/);
    if (!match) throw new Error(`Invalid catalog date: ${value}`);
    return `${match[3]}-${match[2]}-${match[1]}`;
}

function reverseCatalog(xml) {
    const ns = "https://example.org/geospatial/catalog/1.0";
    const root = xml.documentElement;
    if (root.localName !== "dataset" || root.namespaceURI !== ns) {
        throw new Error("Expected a geospatial catalog XML document.");
    }
    const children = (parent, name) => parent ? [...parent.children].filter(node => node.localName === name && node.namespaceURI === ns) : [];
    const child = (parent, name) => children(parent, name)[0];
    const text = (parent, name) => child(parent, name)?.textContent ?? "";
    const spatial = child(root, "spatialCoverage");
    const crs = child(spatial, "coordinateReferenceSystem");
    const box = child(spatial, "boundingBox");
    const temporal = child(root, "temporalCoverage");
    const accuracy = child(root, "horizontalAccuracy");
    const contact = child(root, "contact");
    const keywords = children(root, "keyword");
    const parties = children(root, "responsibleParty");
    const partyOrganisation = role => text(parties.find(party => text(party, "role") === role), "organisation");
    const crsCode = crs?.getAttribute("epsg-code") || coordinateReferenceSystems.find(item => item.fullName === crs?.textContent)?.value || crs?.textContent || "";
    const result = {
        identification: {
            "metadata-identifier": text(root, "identifier"), title: text(root, "title"), abstract: text(root, "abstract"),
            "resource-type": root.getAttribute("resource-type") ?? "", "theme-keyword": keywords[0]?.textContent ?? "",
            "place-name": keywords[1]?.textContent ?? "", "publication-date": parseCatalogDate(text(root, "publicationDate"))
        },
        spatial: {
            "coordinate-reference-system": crsCode, "west-bound-longitude": box?.getAttribute("west") ?? "",
            "east-bound-longitude": box?.getAttribute("east") ?? "", "south-bound-latitude": box?.getAttribute("south") ?? "",
            "north-bound-latitude": box?.getAttribute("north") ?? ""
        },
        temporal: { "start-date": parseCatalogDate(temporal?.getAttribute("start") ?? ""), "end-date": parseCatalogDate(temporal?.getAttribute("end") ?? "") },
        quality: { "horizontal-accuracy": accuracy?.textContent ?? "", "accuracy-unit": accuracy?.getAttribute("unit") ?? "", lineage: text(root, "lineage") },
        contact: { organisation: text(contact, "organisation"), role: contact?.getAttribute("role") ?? "", email: text(contact, "email"), "resource-provider": partyOrganisation("resource-provider"), custodian: partyOrganisation("custodian") }
    };
    const mappedFields = [
        [result.identification, "metadata-identifier", child(root, "identifier")],
        [result.identification, "title", child(root, "title")],
        [result.identification, "abstract", child(root, "abstract")],
        [result.identification, "resource-type", root.hasAttribute("resource-type")],
        [result.identification, "theme-keyword", keywords[0]],
        [result.identification, "place-name", keywords[1]],
        [result.identification, "publication-date", child(root, "publicationDate")],
        [result.spatial, "coordinate-reference-system", crs],
        ...["west", "east", "south", "north"].map((direction, index) => [result.spatial, ["west-bound-longitude", "east-bound-longitude", "south-bound-latitude", "north-bound-latitude"][index], box?.hasAttribute(direction)]),
        [result.temporal, "start-date", temporal?.hasAttribute("start")],
        [result.temporal, "end-date", temporal?.hasAttribute("end")],
        [result.quality, "horizontal-accuracy", accuracy],
        [result.quality, "accuracy-unit", accuracy?.hasAttribute("unit")],
        [result.quality, "lineage", child(root, "lineage")],
        [result.contact, "organisation", child(contact, "organisation")],
        [result.contact, "role", contact?.hasAttribute("role")],
        [result.contact, "email", child(contact, "email")],
        [result.contact, "resource-provider", parties.find(party => text(party, "role") === "resource-provider")],
        [result.contact, "custodian", parties.find(party => text(party, "role") === "custodian")]
    ];
    mappedFields.forEach(([group, name, present]) => { if (!present) delete group[name]; });
    return result;
}

const transformations = {
    iso19115: {
        label: "ISO 19115-style XML",

        transform: metadata => ({
            "gmd:MD_Metadata": {
                $namespaces: {
                    gmd: "http://www.isotc211.org/2005/gmd",
                    gco: "http://www.isotc211.org/2005/gco"
                },
                "gmd:fileIdentifier": {
                    "gco:CharacterString": metadata.identification["metadata-identifier"]
                },
                "gmd:language": {
                    "gco:CharacterString": "eng"
                },
                "gmd:identificationInfo": {
                    "gmd:MD_DataIdentification": {
                        "gmd:citation": {
                            "gmd:CI_Citation": {
                                "gmd:title": {
                                    "gco:CharacterString": metadata.identification.title
                                },
                                "gmd:date": {
                                    "gmd:CI_Date": {
                                        "gmd:date": {
                                            "gco:Date": metadata.identification["publication-date"]
                                        }
                                    }
                                }
                            }
                        },
                        "gmd:abstract": {
                            "gco:CharacterString": metadata.identification.abstract
                        },
                        "gmd:topicCategory": {
                            "gmd:MD_TopicCategoryCode": metadata.identification["topic-category"]
                        },
                        "gmd:descriptiveKeywords": [
                            {
                                "gmd:MD_Keywords": {
                                    "gmd:keyword": {
                                        "gco:CharacterString": metadata.identification["theme-keyword"]
                                    }
                                }
                            },
                            {
                                "gmd:MD_Keywords": {
                                    "gmd:keyword": {
                                        "gco:CharacterString": metadata.identification["place-name"]
                                    }
                                }
                            }
                        ],
                        "gmd:extent": {
                            "gmd:EX_Extent": {
                                "gmd:geographicElement": {
                                    "gmd:EX_GeographicBoundingBox": {
                                        "gmd:westBoundLongitude": {
                                            "gco:Decimal": metadata.spatial["west-bound-longitude"]
                                        },
                                        "gmd:eastBoundLongitude": {
                                            "gco:Decimal": metadata.spatial["east-bound-longitude"]
                                        },
                                        "gmd:southBoundLatitude": {
                                            "gco:Decimal": metadata.spatial["south-bound-latitude"]
                                        },
                                        "gmd:northBoundLatitude": {
                                            "gco:Decimal": metadata.spatial["north-bound-latitude"]
                                        }
                                    }
                                }
                            }
                        },
                        "gmd:referenceSystemInfo": {
                            "gmd:MD_ReferenceSystem": {
                                "gmd:referenceSystemIdentifier": {
                                    "gmd:RS_Identifier": {
                                        "gmd:code": {
                                            "gco:CharacterString": metadata.spatial["coordinate-reference-system"]
                                        }
                                    }
                                }
                            }
                        },
                        "gmd:pointOfContact": {
                            "gmd:CI_ResponsibleParty": {
                                "gmd:organisationName": {
                                    "gco:CharacterString": metadata.contact.organisation
                                },
                                "gmd:contactInfo": {
                                    "gmd:CI_Contact": {
                                        "gmd:address": {
                                            "gmd:CI_Address": {
                                                "gmd:electronicMailAddress": {
                                                    "gco:CharacterString": metadata.contact.email
                                                }
                                            }
                                        }
                                    }
                                },
                                "gmd:role": {
                                    "gmd:CI_RoleCode": {
                                        $attributes: { codeListValue: metadata.contact.role },
                                        $text: metadata.contact.role
                                    }
                                }
                            }
                        }
                    }
                }
            }
        })
    },

    geospatialCatalog: {
        label: "Geospatial catalog XML",
        reverse: reverseCatalog,

        transform: metadata => ({
            "geo:dataset": {
                $namespaces: {
                    geo: "https://example.org/geospatial/catalog/1.0"
                },
                $attributes: {
                    "schema-version": "1.0",
                    "resource-type": metadata.identification["resource-type"]
                },
                "geo:identifier": metadata.identification["metadata-identifier"],
                "geo:title": metadata.identification.title,
                "geo:abstract": metadata.identification.abstract,
                "geo:publicationDate": formatCatalogDate(metadata.identification["publication-date"]),
                "geo:keyword": [
                    metadata.identification["theme-keyword"],
                    metadata.identification["place-name"]
                ],
                "geo:spatialCoverage": {
                    "geo:coordinateReferenceSystem": {
                        $attributes: {
                            "epsg-code": metadata.spatial["coordinate-reference-system"]
                        },
                        $text: getCrsName(metadata.spatial["coordinate-reference-system"])
                    },
                    "geo:boundingBox": {
                        $attributes: {
                            west: metadata.spatial["west-bound-longitude"],
                            east: metadata.spatial["east-bound-longitude"],
                            south: metadata.spatial["south-bound-latitude"],
                            north: metadata.spatial["north-bound-latitude"]
                        }
                    }
                },
                "geo:temporalCoverage": {
                    $attributes: {
                        start: formatCatalogDate(metadata.temporal["start-date"]),
                        end: formatCatalogDate(metadata.temporal["end-date"])
                    }
                },
                "geo:horizontalAccuracy": {
                    $attributes: {
                        unit: metadata.quality["accuracy-unit"],
                        type: "horizontal"
                    },
                    $text: metadata.quality["horizontal-accuracy"]
                },
                "geo:lineage": metadata.quality.lineage,
                "geo:responsibleParty": [
                    { organisation: metadata.contact["resource-provider"], role: "resource-provider" },
                    { organisation: metadata.contact.custodian, role: "custodian" }
                ].filter(party => party.organisation.trim()).map(party => ({
                    "geo:organisation": party.organisation,
                    "geo:role": party.role
                })),
                "geo:contact": {
                    $attributes: {
                        role: metadata.contact.role
                    },
                    "geo:organisation": metadata.contact.organisation,
                    "geo:email": metadata.contact.email
                }
            }
        })
    }
};
