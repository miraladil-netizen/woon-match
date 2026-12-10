"""Build the website's data files from the Woon Match package and Wilhem's ML labels.
Usage: python3 build_data.py PACKAGE_DIR OUT_DIR ML_LABELS_CSV
ML_LABELS_CSV is outputs/labels_all_adverts.csv from the woon_match_ml notebook."""
import sys, json, re, math, gzip, os
import pandas as pd
from rdflib import Graph, Namespace, URIRef
P, OUT, MLCSV = sys.argv[1], sys.argv[2], sys.argv[3]
WM = Namespace("https://example.org/woonmatch/ontology#")
WMV = Namespace("https://example.org/woonmatch/vocab#")
SKOS = Namespace("http://www.w3.org/2004/02/skos/core#")
DCT = Namespace("http://purl.org/dc/terms/")

J = pd.read_csv(f"{P}/6_input_data/woonmatch_amsterdam_joined.csv")
LOC = pd.read_csv(f"{P}/6_input_data/woonmatch_location_and_dates.csv").set_index("id")
ML = pd.read_csv(MLCSV, dtype=str).set_index("externalId")
# Cover photo links from the Kaggle data (ml/data/properties_amsterdam.jsonl.gz, column coverImageUrl). Many still load from Kamernet; some are dead.
KAGGLE = os.path.join(os.path.dirname(MLCSV), "..", "data", "properties_amsterdam.jsonl.gz")
PHOTO = {}
for line in gzip.open(KAGGLE, "rt"):
    r_ = json.loads(line); u = r_.get("coverImageUrl") or ""
    if u.startswith("https://resources.kamernet.nl/image/"): PHOTO[r_["externalId"]] = u.rsplit("/", 1)[1]
# Rent estimate from ml/woon_match_rent.ipynb: plain gradient boosting on the advert facts, one model per landlord fold
EST = pd.read_csv(os.path.join(os.path.dirname(MLCSV), "rent_estimates_all_adverts.csv")).set_index("externalId")

g = Graph(); g.parse(f"{P}/2_data_as_rdf/woonmatch-rules-output.ttl")
rules = {}
def key(s): return str(s).split("/data/")[1].split("_", 1)[1]
for s, p, o in g:
    s = str(s)
    if "/data/terms_" in s or "/data/home_" in s:
        k = key(s); name = str(p).split("#")[1]
        rules.setdefault(k, {})[name] = o.toPython()
    elif "/data/listing_" in s and p == WM.usesTerm:
        k = key(s.split("_ev_")[0]); rules.setdefault(k, {}).setdefault("terms", []).append(str(o).split("#")[1])
    elif s.endswith("_ev_intl") and p == WM.supportingText:
        k = key(s[:-len("_ev_intl")]); rules.setdefault(k, {})["intlWords"] = str(o)

def nz(v):
    if v is None: return None
    if isinstance(v, float) and math.isnan(v): return None
    return v
def num(v):
    v = nz(v)
    if v is None: return None
    v = float(v); return int(v) if v.is_integer() else v

CLASS9 = {"zeer onvoldoende":1,"ruim onvoldoende":2,"onvoldoende":3,"zwak":4,"voldoende":5,"ruim voldoende":6,"goed":7,"zeer goed":8,"uitstekend":9}
FURN = {"Furnished":"gemeubileerd","Unfurnished":"gestoffeerd","Uncarpeted":"kaal"}
GEN = {"Female":"woman","Male":"man","Mixed":"mixed","Not important":"any"}
PEOPLE = {"1 person":1,"2 persons":2,"3 persons":3,"4 persons":4,"5 persons":5,"> 5 persons":6}
PETS = {"No":"no","Yes":"yes","By mutual agreement":"by agreement"}
OCC = re.compile(r"(max(imaal|imum)?\.?\s*(2|twee|two)\s*(personen|persons|people|pers)|(2|twee|two)\s*(personen|persons|people)|\bcouples?\b|\bstel(len)?\b|samenwonend|for two|voor twee|single (person|tenant) only|1 person only|één persoon|1 persoon|alleen voor 1|only (one|1) person)", re.I)
IMG = {"room-1691267":"room-1","room-1731811":"room-2","room-1742761":"room-3","room-1731817":"room-4","room-1737097":"room-5",
       "studio-1691507":"studio-1","room-1732518":"studio-2","apartment-1690524":"apartment-1","apartment-1689923":"apartment-2"}

# Word patterns from Wilhem's notebook (woon_match_ml.ipynb), used here only to show which words a label rests on
REGISTRATION = r"\b(regist\w*|inschrij\w*|ingeschreven|bsn|brp)\b"
AMENITIES = (r"\b(public transport|openbaar vervoer|metro\w*|tram\w*|bus|station|ferry|supermarkt?s?|supermarkets|"
             r"albert heijn|shops?|shopping|stores?|winkels?|winkelcentrum|restaurants?|cafes?|bars|\w*markt|market|"
             r"city cent(re|er)|centrum|cent(re|er) of|(?!car)\w*park|universit\w*|uva|vu|schools?|gym|hospital|"
             r"schiphol|airport|a10|ring road|beach)\b")
VIEW = r"\b(views?|uitzicht|overlooking|overlooks|zicht op|looks? out (on|over))\b"
def cue(pattern, text, skip_fee=False):
    t = (text or "").replace("’", "'").replace("´", "'")
    for m in re.finditer(pattern, t, re.I):
        if skip_fee and re.match(r"\W*(costs?|fees?|kosten)", t[m.end():], re.I): continue
        return m.group(0)
    return None
REG = {"possible": "possible", "not_possible": "not possible", "not_mentioned": None}
SRC = {"hand label": "hand", "word_rules": "inferred"}

areas, ads, dropped = {}, [], []
dims = ["physical_environment","nuisance_and_safety","social_cohesion","facilities","housing_stock"]
for r in J.itertuples(index=False):
    r = r._asdict(); i = r["id"]; pc = str(r["pc4"])
    if pc not in areas:
        areas[pc] = {"hood": r["neighbourhood"], "cls": CLASS9[r["lbm_class_nl"]], "nl": r["lbm_class_nl"], "vs": r["vs_dutch_average"],
                     "dims": {d: r[f"area_{d}_step"] for d in dims}}
    ru = rules.get(i, {})
    a = {"id": i, "t": {"Room":"room","Apartment":"apartment","Studio":"studio","Anti-squat":"anti-squat","Student residence":"student residence"}[r["ptype"]],
         "rent": int(r["rent"]), "m2": num(r["area"]), "pc": pc,
         "furn": FURN.get(nz(r["furnish"])), "util": r["rentdetail"] == "Utilities incl.", "extra": num(r["addcosts"]), "dep": num(r["deposit"]),
         "total": num(ru.get("totalMonthlyCost")),
         "from": nz(r["available_from"]), "until": nz(r["available_until"]), "stay": r["length_of_stay"],
         "people": PEOPLE.get(r["mcap"]), "gender": GEN[r["mgender"]],
         "status": None if r["tenant_status"] == "any" else r["tenant_status"].split("; "),
         "age": [num(r["min_age"]), num(r["max_age"])],
         "students": nz(ru.get("openToStudents")), "intl": nz(ru.get("openToInternationals")), "intlW": ru.get("intlWords"),
         "own": nz(ru.get("ownKitchenAndBathroom")),
         "kitchen": nz(r["own_kitchen"]), "shower": nz(r["own_shower"]), "toilet": nz(r["own_toilet"]), "living": nz(r["own_living"]),
         "mates": num(r["housemates"]), "matesG": nz(r["housemates_gender"]), "lang": nz(r["languages"]),
         "pets": PETS[r["pets"]], "energy": nz(r["energy_label"]),
         "terms": sorted(set(ru.get("terms", []))), "text": r["text"]}
    if i in LOC.index:
        l = LOC.loc[i]; a["lat"], a["lon"] = round(float(l.latitude), 5), round(float(l.longitude), 5)
        a["seen"] = [l.first_seen, l.last_seen]; a["postal"] = l.postal_code
    if i in ML.index:
        m = ML.loc[i]
        v = REG[m.registration]
        src = SRC[m.registration_source]
        a["reg"] = {"v": v, "ev": "hand" if src == "hand" else "inferred" if v else "none",
                    "w": cue(REGISTRATION, r["text"], True) if v and m.registration_source == "word_rules" else None}
        for c, k, pat in (("amenities", "nearby", AMENITIES), ("view", "view", VIEW)):
            if m[c] == "1":
                a[k] = {"ev": SRC[m[c + "_source"]], "w": cue(pat, r["text"]) if m[c + "_source"] == "word_rules" else None}
    else:
        a["reg"] = {"v": None, "ev": "none"}
    # The rent estimate (EST) is no longer shown on the site (Miral, 10 Dec 2026), so it is not written to the data.
    if a["people"] is None:
        m = OCC.search(r["text"] or "")
        if m: a["occW"] = m.group(0)
    if i in IMG: a["img"] = f"assets/img/homes/{IMG[i]}.jpg"
    if i in PHOTO: a["photo"] = PHOTO[i]
    # A monthly price under EUR 200 is a typo in the advert (e.g. EUR 1); leave those adverts out
    if (a["total"] if a["total"] is not None else a["rent"]) < 200:
        dropped.append(i); continue
    ads.append({k: v for k, v in a.items() if v is not None and v != [] and v != [None, None]})

# Dutch terms with sources, straight from the vocabulary
v = Graph(); v.parse(f"{P}/1_ontology/woonmatch-vocab.ttl")
terms = []
for scheme, group in ((WMV.RentalTerms, None), (WMV.FurnishingLevels, "Furnishing"), (WMV.ContractTypes, "Contracts")):
    for c in v.subjects(SKOS.inScheme, scheme):
        lab = lambda p, lang: next((str(o) for o in v.objects(c, p) if getattr(o, "language", None) == lang), None)
        t = {"id": str(c).split("#")[1], "nl": lab(SKOS.prefLabel, "nl"), "en": lab(SKOS.prefLabel, "en"),
             "alt": [str(o) for o in v.objects(c, SKOS.altLabel)], "def": lab(SKOS.definition, "en"),
             "hist": lab(SKOS.historyNote, "en") or lab(SKOS.scopeNote, "en"),
             "src": sorted(str(o) for o in v.objects(c, DCT.source)), "date": next((str(o) for o in v.objects(c, DCT.date)), None),
             "group": group, "n": sum(1 for a in ads if str(c).split("#")[1] in a.get("terms", []))}
        terms.append(t)
# Same home listed again later: the adverts share one home (see link_relisted.py)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import link_relisted
HOMES = link_relisted.link(ads)
link_relisted.write_ttl(HOMES, f"{OUT}/woonmatch-relisted-homes.ttl")
json.dump({"areas": areas, "adverts": ads}, open(f"{OUT}/adverts.json", "w"), ensure_ascii=False, separators=(",", ":"))
json.dump(terms, open(f"{OUT}/terms.json", "w"), ensure_ascii=False, indent=1)
print(len(ads), "adverts (", len(dropped), "left out for a price under EUR 200),", len(areas), "areas,", len(terms), "terms,", len(HOMES), "homes listed more than once")
