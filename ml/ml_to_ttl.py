"""Write the ML results that the website uses as RDF, in the same Evidence + PROV-O pattern as the package's 2_data_as_rdf files.
Usage (from the repo root): python3 ml/ml_to_ttl.py
Reads   ml/outputs/labels_all_adverts.csv        (woon_match_ml.ipynb: hand labels + word rules)
        ml/outputs/rent_estimates_all_adverts.csv (woon_match_rent.ipynb: gradient boosting on the facts)
        data/adverts.json                         (the 5,968 adverts on the site, after cleaning)
        ml/data/properties_amsterdam.jsonl.gz     (advert text, for the supporting words)
Writes  ml/outputs/woonmatch-ml-labels.ttl
This file replaces the package's woonmatch-predictions.ttl (old registration classifier) and
woonmatch-rent-estimates.ttl (old rent model). woonmatch-labels.ttl (the first 400 hand labels) is unchanged."""
import json, gzip, re
import pandas as pd
from rdflib import Graph, Namespace, Literal, RDF
from rdflib.namespace import XSD
EX = Namespace("https://example.org/woonmatch/data/")
WM = Namespace("https://example.org/woonmatch/ontology#")
WMV = Namespace("https://example.org/woonmatch/vocab#")
PROV = Namespace("http://www.w3.org/ns/prov#")

# Same word patterns as Wilhem's notebook (and build/build_data.py)
REGISTRATION = r"\b(regist\w*|inschrij\w*|ingeschreven|bsn|brp)\b"
AMENITIES = (r"\b(public transport|openbaar vervoer|metro\w*|tram\w*|bus|station|ferry|supermarkt?s?|supermarkets|"
             r"albert heijn|shops?|shopping|stores?|winkels?|winkelcentrum|restaurants?|cafes?|bars|\w*markt|market|"
             r"city cent(re|er)|centrum|cent(re|er) of|(?!car)\w*park|universit\w*|uva|vu|schools?|gym|hospital|"
             r"schiphol|airport|a10|ring road|beach)\b")
VIEW = r"\b(views?|uitzicht|overlooking|overlooks|zicht op|looks? out (on|over))\b"
def snippet(pattern, text, skip_fee=False):
    """The words around the first match, like the supportingText of the old prediction file."""
    t = re.sub(r"\s+", " ", (text or "").replace("’", "'").replace("´", "'"))
    for m in re.finditer(pattern, t, re.I):
        if skip_fee and re.match(r"\W*(costs?|fees?|kosten)", t[m.end():], re.I): continue
        return t[max(0, m.start() - 60):m.end() + 60].strip()
    return None

site = {a["id"] for a in json.load(open("data/adverts.json"))["adverts"]}
text = {}
for line in gzip.open("ml/data/properties_amsterdam.jsonl.gz", "rt"):
    r = json.loads(line)
    if r["externalId"] in site: text[r["externalId"]] = r.get("descriptionNonTranslated") or r.get("descriptionTranslated") or ""
ML = pd.read_csv("ml/outputs/labels_all_adverts.csv", dtype=str).set_index("externalId")
EST = pd.read_csv("ml/outputs/rent_estimates_all_adverts.csv").set_index("externalId")

g = Graph()
for p, ns in (("ex", EX), ("wm", WM), ("wmv", WMV), ("prov", PROV), ("xsd", XSD)): g.bind(p, ns)
g.add((EX.word_rules, RDF.type, PROV.SoftwareAgent))          # word rules in woon_match_ml.ipynb
g.add((EX.annotators, RDF.type, PROV.Agent))                    # the team's hand labels (450)
g.add((EX.model_expected_rent_gb, RDF.type, PROV.SoftwareAgent))  # gradient boosting in woon_match_rent.ipynb
REGV = {"possible": WMV.RegistrationPossible, "not_possible": WMV.RegistrationNotPossible}

def evidence(i, fact, prop, src, found, pattern=None, skip_fee=False):
    hand = src == "hand label"
    ev = EX[f"listing_{i}_ev_{fact}_{'hand' if hand else 'rules'}"]
    g.add((EX[f"listing_{i}"], WM.hasEvidence, ev))
    g.add((ev, RDF.type, WM.Evidence)); g.add((ev, WM.aboutProperty, prop))
    g.add((ev, WM.evidenceType, WM.NotMentioned if not found else WM.HandLabelled if hand else WM.Inferred))
    g.add((ev, PROV.wasAttributedTo, EX.annotators if hand else EX.word_rules))
    if found and not hand and pattern:
        s = snippet(pattern, text.get(i), skip_fee)
        if s: g.add((ev, WM.supportingText, Literal(s)))

n = {"reg": 0, "nearby": 0, "view": 0, "rent": 0}
for i in sorted(site):
    if i in ML.index:
        m = ML.loc[i]
        v = REGV.get(m.registration)
        if v is not None: g.add((EX[f"terms_{i}"], WM.registration, v)); n["reg"] += 1
        evidence(i, "registration", WM.registration, m.registration_source, v is not None, REGISTRATION, True)
        for col, fact, prop, pat in (("amenities", "nearby", WM.mentionsNearbyFacilities, AMENITIES), ("view", "view", WM.mentionsView, VIEW)):
            if m[col] == "1":   # a 0 only means the words were not found, so nothing is stated (open world)
                g.add((EX[f"home_{i}"], prop, Literal(True))); n[fact] += 1
                evidence(i, fact, prop, m[col + "_source"], True, pat)
    if i in EST.index:
        e = EST.loc[i]; L = EX[f"listing_{i}"]; ev = EX[f"listing_{i}_ev_expected_rent_gb"]
        g.add((L, WM.expectedRentLow, Literal(f"{e.low:.1f}", datatype=XSD.decimal)))
        g.add((L, WM.expectedRentHigh, Literal(f"{e.high:.1f}", datatype=XSD.decimal)))
        g.add((L, WM.hasEvidence, ev)); g.add((ev, RDF.type, WM.Evidence))
        g.add((ev, WM.aboutProperty, WM.expectedRentLow)); g.add((ev, WM.aboutProperty, WM.expectedRentHigh))
        g.add((ev, WM.evidenceType, WM.Predicted)); g.add((ev, PROV.wasAttributedTo, EX.model_expected_rent_gb))
        n["rent"] += 1
g.serialize("ml/outputs/woonmatch-ml-labels.ttl", format="turtle")
print(len(site), "adverts;", n, ";", len(g), "triples")
