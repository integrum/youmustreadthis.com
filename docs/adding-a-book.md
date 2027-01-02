# Adding a book

1. **Choose the slug.** Lowercase words with hyphens, usually the title without its subtitle: `turn-the-ship-around`. It becomes the address, `/books/<slug>/`, so don't change it later.
2. **Add the cover** as `img/<slug>.jpg` (see [Cover image](#cover-image)).
3. **Copy the template** and fill in every field (see [Front matter](#front-matter)):

   ```sh
   cp docs/book-template.md _books/<slug>.md
   ```

4. **Put the book in a reading path** (see [Reading path](#reading-path)). The build stops if a book is in none.
5. **Redraw the social cards** with `npm run social-cards`, and commit what it changes. The preview images of the reading paths, `/paths/` and `/books/` show covers, so a new book can change some of them. It needs `rsvg-convert`, ImageMagick 7 and the Liberation Sans font.
6. **Update the counts** at the top of `scripts/validate-jsonld.mjs`: `EXPECTED_BOOKS`, `EXPECTED_ISBNS`, `EXPECTED_WIKIDATA` and `EXPECTED_OPENLIBRARY`.
7. **Build and check:**

   ```sh
   npm run build
   npm run validate:jsonld
   npm run validate:library
   npm run validate:paths
   npm run validate:social-cards
   npm run test:system
   ```

8. Open a pull request. Merging it to `master` publishes the book.

The book page, author pages, homepage, library, book finder, sitemap, feed and `llms.txt` all update from these files.

## Front matter

| Field | Required | Value |
| --- | --- | --- |
| `title` | yes | Full title in quotes, with a colon before the subtitle. Long titles are cut at the colon in search results. |
| `author` | yes | Names separated by commas, "and" or "with". Don't write suffixes such as ", Jr.": a comma starts a new author. Each author gets a page. If the site already spells the name another way, add the new form to `author_aliases` in `_config.yml`. |
| `amazon` | yes | `https://www.amazon.com/dp/<ASIN>/` (see [ASIN](#asin)). |
| `isbn` | no | ISBN-10 of the same edition, in quotes. |
| `wikidata` | no | The Q-id of the book (not of one edition) on [Wikidata](https://www.wikidata.org/). |
| `openlibrary` | no | The work id, `OL…W`. Open `https://openlibrary.org/isbn/<ISBN>` and follow it to the work. |
| `image` | yes | File name of the cover in `img/`, without the folder. |
| `image_width`, `image_height` | yes | The file's real size in pixels. |
| `rating` | no | 1 to 5; 5 when left out. |

Delete an optional line you have no value for. The text below the front matter is the blurb.

## Cover image

- The front cover only, for the same edition as the ASIN, as a JPEG.
- Best size: 600 pixels wide or more. Smallest: 320 × 480. The site shows covers up to 192 pixels wide on a desktop and nearly the full screen width on a phone, and never enlarges them.
- Don't resize a small file up, and don't crop it to a fixed shape.
- Read the real size with `identify img/<slug>.jpg` (ImageMagick) and copy it to `image_width` and `image_height`.
- Browsers keep images for a week, so give a replacement cover a new file name.

## ASIN

The ASIN is Amazon's 10-character product id. It follows `/dp/` in a product page's address, and is also listed under "Product details". For a printed book it is the ISBN-10. Use the print edition, not Kindle or Audible, and open the link once to check it is the right book and edition.

## Reading path

Add the book to the `books` list of a file in `_paths/`, where it belongs in the reading order:

```yaml
  - slug: turn-the-ship-around
    topic: "Giving control to your team"
    focus: "Put it into practice: how a submarine captain gave control to the crew instead of giving orders."
```

- `topic` is the book finder's answer and the book's summary in `llms.txt`. It must be different from the other topics in the path.
- `focus` is one sentence on what the book adds at this point in the path.
- A path holds 3 to 8 books. Update the path's `description` (155 characters or fewer) when it states a count, and the range in the `description` of `paths/index.html`.

A book can be in several paths. The homepage lists it once, under the first of them by the paths' `order`, and every other list of books follows the homepage's order.
