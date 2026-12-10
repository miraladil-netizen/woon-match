# Woon Match

**Amsterdam rental listings, with evidence for every fact.**

Live website: https://miraladil-netizen.github.io/woon-match/

Woon Match is a proof of concept by Group 5 for the course Information Organisation (University of Amsterdam, 2026). It turns 5,968 rental adverts from Kamernet (July 2019 to March 2020) into the same set of facts, so that people can filter on what matters to them. Every fact on the site says where it comes from, and adverts that leave something out are shown separately instead of being hidden.

## What you can do on the site

- **Filter on facts that are usually buried in the advert text**, such as whether you can register at the address, who the home is for and how many people may live there.
- **See which adverts don't say.** If an advert leaves out a fact you filtered on, you can still see it in its own list, after the matches.
- **See where each fact comes from.** Each fact carries one of six source tags:

  | Tag | Meaning |
  |---|---|
  | From the landlord | The landlord filled this in on Kamernet. |
  | Auto-extracted | Our code took this from the advert automatically (key words in the description, or a calculation from the landlord's fields). No one checked it by hand. |
  | Checked by our team | One of us read the advert and noted this. |
  | Government data | Looked up by postcode in a government dataset. |
  | Not in the advert | The advert does not say this. |

- **Look up Dutch renting terms** such as *kaal*, *borg* and *g/w/l*, linked from every advert.
- **Check the neighbourhood** with the government's liveability rating (Leefbaarometer 2020) and its five parts.
- **Compare up to three adverts** and **preview an application** with a list of questions to ask the landlord. Nothing is sent.

Three example users guide the design: Lina, an international student who needs to register; Sara, who wants a long-term room that is open to her; and Daniel, who is looking for a home for a couple.

## Repository structure

```
index.html                  the page shell (header, footer, script and style links)
assets/
  css/style.css             all styles
  js/app.js                 the whole website: filters, pages and routing
  img/illustrations/        home page illustrations (AI-generated)
  img/homes/                pictures shown on adverts (AI-generated, labelled as such on the site)
data/
  adverts.json              the 5,968 adverts as facts, with their sources
  terms.json                Dutch renting terms with definitions and sources
build/
  build_data.py             makes the two data files from the Woon Match package and the ML labels
  link_relisted.py          links adverts that are the same home listed again later (512 homes, 1,166 adverts)
ml/
  woon_match_ml.ipynb       the machine-learning notebook: word rules vs logistic regression vs random forest
  data/                     the adverts and the 450 hand labels (with the original label files and labelling notes)
  outputs/                  results, confusion matrices and the labels for every advert
  README.md                 how to set up and run the notebook
.nojekyll                   tells GitHub Pages to serve the files as they are
```

The website is plain HTML, CSS and JavaScript. It has no build step and no server code.

## Run it on your own computer

Open a terminal in this folder and run:

    python3 -m http.server 8000

Then go to http://localhost:8000. Double-clicking `index.html` does not work, because browsers block loading the data files that way. The map and the font need an internet connection. Everything else works offline.

## Rebuild the data

`build/build_data.py` makes `data/adverts.json` and `data/terms.json` from the Woon Match package (version of 6 December 2026) and the labels from the group's ML notebook in `ml/`:

    pip install pandas openpyxl rdflib
    python3 build/build_data.py path/to/woonmatch_package data ml/outputs/labels_all_adverts.csv

It reads these files:

| File in the package | Used for |
|---|---|
| `6_input_data/woonmatch_amsterdam_joined.csv` | the adverts joined with the Leefbaarometer |
| `6_input_data/woonmatch_location_and_dates.csv` | map positions and dates |
| `ml/outputs/labels_all_adverts.csv` (in this repository) | registration, places nearby and view for every advert: hand labels for 450 adverts, word rules for the rest |
| `2_data_as_rdf/woonmatch-rules-output.ttl` | facts worked out by the ontology rules |
| `1_ontology/woonmatch-vocab.ttl` | the Dutch renting terms |

Run it again after any of those files change. The script leaves out adverts whose monthly price is under €200 (16 adverts with typos such as €1 a month).

## How the labels were made

The group hand-labelled 450 adverts for registration, places nearby, quiet surroundings and view. On those, simple word rules were compared with logistic regression and a random forest. The word rules scored best on all four labels (registration: accuracy 0.94, macro F1 0.90 on a held-out set), so the word rules label every other advert. The notebook and its results are in `ml/`.

The group also tried a rent estimate (what similar homes ask), in `ml/woon_match_rent.ipynb`. It is not shown on the website.

## Sources and licences

- **Adverts:** [Netherlands Rent Properties](https://www.kaggle.com/datasets/juangesino/netherlands-rent-properties) by Juan Gesino, CC BY 4.0, scraped from kamernet.nl. These are old adverts and are no longer available.
- **Liveability:** Leefbaarometer 2020, by 4-digit postcode. Neighbourhood names come from Statistics Netherlands (CBS).
- **Map:** © OpenStreetMap contributors, shown with Leaflet.
- **Photos:** each advert shows its cover photo, loaded directly from Kamernet (`coverImageUrl` in the Kaggle data). The photos belong to the advertisers and are not copied into this repository. Some links no longer work; then the site shows an AI picture instead.
- **AI images:** the illustrations and the nine home pictures were made with AI tools. Every AI picture on the site is labelled as an AI image, not a photo of the home.

## Team

Group 5, Information Organisation, University of Amsterdam, 2026: Miral (ontology and website), Hana and Justin (hand labelling, data cleaning and joining), and Wilhem (machine learning, `ml/`).

## Homes listed more than once

Some homes were advertised again after the first advert went offline, sometimes at a new price. `build/link_relisted.py` finds them: same landlord, street, postcode, type and size, and never online at the same time. It found 512 homes behind 1,166 adverts; 273 of them changed price. All 5,968 adverts stay on the site, and each advert page lists the home's other adverts and rents.

In RDF (`data/woonmatch-relisted-homes.ttl`) these adverts are separate `wm:Listing`s that share one `wm:Home` through `wm:offersHome`, with an `wm:Inferred` evidence node each. The ontology itself is unchanged. For these adverts the file replaces the `wm:offersHome` triples in the package's `woonmatch-listings.ttl`; `owl:sameAs` links the old home nodes to the shared one.
