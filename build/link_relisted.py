"""Link adverts that are the same home listed again at a later time.

Two adverts are the same home when the Kaggle data gives them the same landlord (userId), street (title),
postcode, type and size, and they were never online at the same time. Adverts that were online together
are left alone: they can be different rooms in one house.

Each linked advert gets "home": the id of the home's first advert. Nothing is removed.
In RDF the linked adverts are several wm:Listing that share one wm:Home (wm:offersHome); the ontology is unchanged.

Usage: python3 build/link_relisted.py   (patches data/adverts.json and writes data/woonmatch-relisted-homes.ttl)
build_data.py calls link() itself."""
import json, gzip, os, sys
from collections import defaultdict
HERE = os.path.dirname(os.path.abspath(__file__))
KAGGLE = os.path.join(HERE, "..", "ml", "data", "properties_amsterdam.jsonl.gz")

def link(ads, kaggle=KAGGLE):
    """Set a["home"] on relisted adverts. Returns {home id: [advert ids, oldest first]}."""
    site = {a["id"]: a for a in ads if a.get("seen")}
    groups = defaultdict(list)
    for line in gzip.open(kaggle, "rt"):
        r = json.loads(line); i = r["externalId"]
        if i in site and r.get("userId") and r.get("title") and r.get("postalCode") and r.get("areaSqm"):
            groups[(r["userId"], r["title"], r["postalCode"], r["propertyType"], r["areaSqm"])].append(i)
    for a in ads: a.pop("home", None)
    homes = {}
    for v in groups.values():
        v = sorted(set(v), key=lambda i: (site[i]["seen"][0], i))
        if len(v) < 2: continue
        if any(site[v[j + 1]]["seen"][0] <= site[v[j]]["seen"][1] for j in range(len(v) - 1)): continue
        homes[v[0]] = v
        for i in v: site[i]["home"] = v[0]
    return homes

def write_ttl(homes, path):
    from rdflib import Graph, Namespace, Literal, RDF
    from rdflib.namespace import OWL, RDFS
    EX = Namespace("https://example.org/woonmatch/data/"); WM = Namespace("https://example.org/woonmatch/ontology#")
    PROV = Namespace("http://www.w3.org/ns/prov#")
    g = Graph(); g.bind("ex", EX); g.bind("wm", WM); g.bind("prov", PROV); g.bind("owl", OWL)
    g.add((EX.relist_rule, RDF.type, PROV.SoftwareAgent))
    g.add((EX.relist_rule, RDFS.label, Literal("Same landlord, street, postcode, type and size, never online at the same time (build/link_relisted.py)", lang="en")))
    for h, ids in homes.items():
        for i in ids:
            L = EX[f"listing_{i}"]; ev = EX[f"listing_{i}_ev_same_home"]
            g.add((L, WM.offersHome, EX[f"home_{h}"]))
            if i != h: g.add((EX[f"home_{i}"], OWL.sameAs, EX[f"home_{h}"]))
            g.add((L, WM.hasEvidence, ev)); g.add((ev, RDF.type, WM.Evidence))
            g.add((ev, WM.aboutProperty, WM.offersHome)); g.add((ev, WM.evidenceType, WM.Inferred))
            g.add((ev, PROV.wasAttributedTo, EX.relist_rule))
    g.serialize(path, format="turtle")
    return len(g)

if __name__ == "__main__":
    p = os.path.join(HERE, "..", "data", "adverts.json")
    d = json.load(open(p)); homes = link(d["adverts"])
    json.dump(d, open(p, "w"), ensure_ascii=False, separators=(",", ":"))
    n = write_ttl(homes, os.path.join(HERE, "..", "data", "woonmatch-relisted-homes.ttl"))
    ads = {a["id"]: a for a in d["adverts"]}
    changed = sum(1 for v in homes.values() if len({ads[i]["rent"] for i in v}) > 1)
    print(len(homes), "homes listed more than once,", sum(map(len, homes.values())), "adverts,", changed, "with a price change,", n, "triples")
