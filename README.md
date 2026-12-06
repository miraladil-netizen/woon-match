# Woon Match

Amsterdam's rental archive, with evidence for every fact. A proof of concept by Group 5, Information Organisation, University of Amsterdam (2026).

The site shows 5,984 Kamernet adverts from July 2019 to March 2020. Every fact on an advert says where it comes from: the landlord's own field, a rule, a model, a hand label, official data, or "not specified in the advert".

## Run it

It is a static site: HTML, CSS and JavaScript, with the data in `data/adverts.json`. No build step.

- Online: GitHub Pages serves the repository's root.
- On a laptop: open a terminal in this folder and run `python3 -m http.server 8000`, then go to http://localhost:8000. (Double-clicking `index.html` does not work, because browsers block loading the data file that way.) The map and the font need an internet connection; everything else works offline.

## Where the data comes from

`build/build_data.py` makes `data/adverts.json` and `data/terms.json` from the Woon Match package (6 December 2026):

    pip install pandas openpyxl rdflib
    python3 build/build_data.py path/to/woonmatch_package data

It reads the joined Kamernet and Leefbaarometer file, the location file, the hand labels (`400labels.xlsx`), the registration predictions, the expected-rent estimates, the rule output (`woonmatch-rules-output.ttl`) and the Dutch terms in `woonmatch-vocab.ttl`. Rebuild after any of those change.

## Sources

- Adverts: [Netherlands Rent Properties](https://www.kaggle.com/datasets/juangesino/netherlands-rent-properties), Juan Gesino, CC BY 4.0 (a scrape of kamernet.nl).
- Liveability: Leefbaarometer 2020, by 4-digit postcode; neighbourhood names from CBS.
- Map: © OpenStreetMap contributors, © CARTO.
- Illustrations and the nine advert pictures were made with AI tools for the prototype; the pictures are labelled "AI image, not a photo".
