## 1. Problem

Learning resources end up scattered across unrelated places: e-books spread over several devices and cloud storage services, links in browser bookmarks, videos in a YouTube watch-later list or saved lecture playlists. The application solves this by keeping every learning resource in one place. It starts with e-books only.


## 2. Users

- Mainly people learning something, at an institution or on their own.
- Also fiction readers.


## 3. Non-functional requirements

- Runs on web (responsive), Android, Windows and Linux; optionally iOS and macOS.
- A collection is typically tens or hundreds of items.


## 4. Epics and stages

#### 4.1. MVP: simple e-book catalog

The application is a service; files are stored on the server.
Serves 2-5 test users.

- **E-01. Authentication.**
- **E-02. E-book CRUD.**
- **E-03. E-book organization.**
- **E-04. Support for multiple file formats.**
- **E-05. Metadata CRUD.**
- **E-06. Empty e-book.**
- **E-07. Additional files, variants and links.**
- **E-08. E-book grouping.**
- **E-09. Interface customization.**
- **E-10. MCP connector.**

#### 4.2. Extended e-book tool

The default changes: files are stored on the user's device and synchronized through the user's own cloud storage. Storage in the service remains available as a separate premium option.
Serves 2-10 test users.

- **E-11. Metadata import from external catalogs.**
- **E-12. Word analysis.**
- **E-13. Conversion.**
- **E-14. E-book content editing.**
- **E-15. Built-in e-book reader.**
- **E-16. Local working environment.**
- **E-17. Synchronization with the user's own cloud storage (Google Drive, Dropbox).**
- **E-18. Regular and Premium users.**
- **E-19. E-book change history.**
  - NOTE: detail this epic later.

#### 4.3. Application for full-fledged work with learning resources

- **E-20. Other material types: YouTube, videos, articles.**


## 5. Features

#### E-01. Authentication
- Sign up with an email and a password, with mandatory email confirmation
- Sign up with Google Auth
- Reset the password
- Change the password while logged in, by entering the current one
- Log in and log out
- NOTE: adding several email addresses and one Google account to an existing user account moves to stage 4.2.

#### E-02. E-book CRUD
- Create an e-book by uploading a file in a supported format
- An encrypted or digitally signed pdf is refused with a notification, on upload and when attaching a file
- Single: view; edit; delete
- List: browse the catalog; filter and sort by metadata; search by title
- Download one or several e-books
- See in Settings how much storage the user's e-book files take up, out of the limit
- A user's e-book files may take up at most 15 GB together; a file that does not fit is refused. Cover images are not counted.
- NOTE: the 15 GB limit is provisional.

#### E-03. E-book organization
- Build a category tree
- Assign one category to an e-book
- Assign a status, with the default values: - (empty), planned, reading, abandoned, finished
- Edit the available status values and set the default one
- Category and status are listed among the metadata fields; each opens its own page
- Organization data is never written to the file's metadata

#### E-04. Support for multiple file formats
- Full support: pdf, epub, fb2
- Limited support: azw3, azw, mobi, djvu, txt, html/htmlz
- Limited support allows attaching the file, editing metadata (in the application, not in the file) and converting to a fully supported format
- NOTE: until stage 4.2 limited support comes without conversion
- NOTE: review format support after stage 4.1.

#### E-05. Metadata CRUD
- View and edit an e-book's metadata (the file's metadata where the format allows it)
- Browse all metadata fields and their values
- Edit field values in bulk
- Fields are of two kinds: default (known to the application) and custom (added by the user, or already present in the e-book file). Both are editable, filterable and sortable.
- Default fields: title, authors, language, publisher, year, ISBN, series, series number, description, tags.
- A custom field is given a type: text, long text, number, date, yes/no, select, list
- A field is global or local
  - A global field is shown on every e-book; a local field only on the e-books with a value in it
  - Default fields are always global; a new custom field is local, whether added by the user or read from a file
  - A custom field is moved between global and local when editing the field
  - When editing an e-book, any local field can be added to it
- See which e-books have a value in a field, default or custom, with a link to each
- Show the cover image read from the file (epub, fb2; for pdf, the first page)
- An e-book without a cover image shows a generated cover
- Change the cover with a jpeg or png image; the change is applied on save and written into the stored file
  - epub, fb2: the image replaces the file's cover, or becomes its cover when the file has none
  - pdf: a choice between Replace (the image replaces the first page) and Add (the image is added as a new first page, after confirmation). Once a page has been added, only Replace is offered.
  - pdf: the new page is as wide as the current first page; its height follows the image's proportions

#### E-06. Empty e-book
- Create an e-book with no file attached
- Add metadata to it
- Give it a cover with a jpeg or png image
- When attaching a file, see the file's metadata next to the saved metadata and choose, for each field that differs, which value to keep; the fields the file has no value for keep the saved value
- When both the e-book and the file have a cover, choose which one to keep; when only one has a cover, that one is kept
  - a saved cover that is kept is written into the attached file, as when changing the cover (E-05); for a pdf, a choice between Replace and Add

#### E-07. Additional files, variants and links
- Additional files: several files of one e-book, e.g. in pdf and fb2
  - An e-book has one primary file; every other file of the e-book is an additional file
  - Add an additional file to an e-book
  - Make an additional file the primary one; the current primary file becomes an additional file
  - A metadata change is written into every file of the e-book
- Variants: one or several sub-books under a base e-book (e.g. in different languages or translations)
  - Choose which metadata is inherited from the base e-book
  - Edit the sub-book metadata that is not inherited
  - Variants do not appear in the catalog
- Links: links from an e-book to other e-books, for when each of them, e.g. each translation of one book, should appear in the catalog
  - Links are shown on the e-book's page, next to its variants
  - Links have no other function

#### E-08. E-book grouping
- NOTE: complete this section after 4.1.

#### E-09. Interface customization
- Choose the theme: light, dark, or system
- Choose the interface language: English, Russian, Latvian or Latin
- Both can be chosen in Settings and, before logging in, on the log-in and sign-up pages
- Both choices are not synchronized between devices

#### E-10. MCP connector
- A remote MCP connector: the user adds it in Claude by its URL and authorizes it with their account
- Read: search and list e-books, and read their metadata, categories and statuses
- Edit: change an e-book's metadata, category and status
- Delete: delete e-books
- Reading, editing and deleting are separate tools, marked as read-only or as changing data, so that the user can allow each one in Claude's connector settings
- NOTE: a Markdown version of each file, so that Claude can read its content, moves to stage 4.2.
