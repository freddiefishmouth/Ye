# Metaflux user guide

Metaflux lets you enter metadata once, then download it as source XML, a selected transformed XML format, or an HTML document.

## Browse a folder of metadata

Open **Metaflux Catalog** from the editor, choose a folder, and select a record in the scrollable side panel to see its metadata. Search filters all loaded records. XML files in subfolders are included; incompatible or malformed files are listed separately. The folder is read locally and must be selected again after reloading the page.

On a hosted site, **Load project records** loads the XML files published with the project. **Choose a folder** remains available for files on your device.

XML files can be up to 2 MiB each, and a catalog load can contain up to 1,000 XML files. Files with XML document type declarations are not supported.

To browse a single file instead, choose **Choose an XML file**. Loading a file, folder, or project records replaces the currently displayed list.

Select a record and choose **Load in editor** to open it for editing. Saving downloads an XML file; it does not update the project repository or the original local file.

Search accepts several words in any order, including words from different metadata fields. Put a phrase in quotes to keep its words together, and use **Clear** to show all records again. Search ignores case and accents.

## Fill in metadata

Complete the fields in the left-hand form. Required fields and invalid values are marked immediately while you type.

The control panel shows the number of completed fields. The transformed XML preview updates as you edit.

## Load existing XML

1. In **Source XML**, select **Load**.
2. Choose an XML file that follows the current source schema.
3. The form fills with its values and the filename field updates to the loaded filename.

If the XML does not match the schema, Metaflux shows an error and leaves the existing form values unchanged.

## Save source XML

1. Enter a name in **File name**. The `.xml` extension is added automatically if needed.
2. Select **Save**.

This creates XML using the source schema shown in the form.

You can save a draft with required fields empty. The editor continues to mark them, and the catalog labels the record **Incomplete** and lists the missing required fields. Incorrectly formatted values must be corrected before saving. Transformed XML and HTML exports still require a valid form.

## Export transformed XML

1. In **Transformed XML**, choose an **Output format**.
2. Review the live syntax-highlighted preview below the control panel sections.
3. Select **Generate transformed XML**.

The transformed file uses the filename in the Source XML section.

To bring a transformed file back into the form, select its output format and choose **Load transformed XML**. Review and confirm the proposed changes. Fields absent from the transformed format retain their current values. The geospatial catalog example supports import; ISO 19115-style import is not yet available.

## Export HTML

Select **Generate HTML metadata document** to download an HTML version of the metadata.

The layout and included fields are controlled by `metadata-template.html`. To change what appears in future HTML exports, edit that template and use placeholders such as `{{identification.title}}` or `{{contact.email}}`.


