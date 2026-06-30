# Product Discovery – Home Goods Catalog

A small product discovery application built around a catalog of approximately 4,000 home goods.

The goal of this project was to create a search experience that feels fast and easy to use. Rather than building a full shopping site, I focused on helping users quickly find and browse products.

## Features

* Instant search across multiple product fields
* Search suggestions while typing
* Category filter
* Stock availability filter
* Sorting options
* Responsive layout for desktop and mobile

## Why I Built It This Way

The assignment placed more emphasis on search than on building a complete storefront, so I started by exploring the dataset to understand what users could search for.

Instead of searching only product titles, the search also looks through descriptions, categories, and brands. This makes it easier to find products without needing the exact product name.

Since the dataset is relatively small (around 4,000 products), I kept the search entirely on the client side. It keeps the application simple while providing instant results without any noticeable delay.

I also tried to keep the interface clean. The goal was to make it easy to start searching immediately without adding controls that didn't improve the experience.

## If I Had More Time

I would spend the next iteration improving the quality of the search instead of adding more features.

Some improvements I'd explore include:

* Typo tolerance
* Synonym matching (for example, searching "couch" would also return "sofa")
* Better relevance ranking
* Personalized recommendations
* Semantic search

## Tradeoff

Client-side search works well for a catalog of this size because it's simple and responsive.

For a much larger catalog, I would move search to a dedicated search service such as Algolia, Elasticsearch, or Meilisearch to improve scalability and search quality.

## Tech Stack

* HTML
* CSS
* JavaScript (Vanilla)

No frameworks or external search libraries were used.

## Running the Project

Clone the repository:

```bash
git clone <repository-url>
```

Move into the project folder:

```bash
cd product-discovery-home-goods
```

Start a local server, for example:

```bash
python -m http.server
```

or

```bash
npx serve
```

Then open the local address shown in your browser.

## Notes

This project was intentionally kept within the suggested time limit for the assignment. The focus was on making thoughtful product decisions around search, usability, and simplicity rather than building a complete e-commerce application.
