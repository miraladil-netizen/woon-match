# Woon Match – ML part

`woon_match_ml.ipynb` labels every Amsterdam advert for registration, amenities, peaceful and view. For each label it compares word rules, logistic regression and a random forest, and uses the best one. Length of stay is taken from the availability field.

## Setup (once)

```powershell
py -m pip install --user pipenv
py -m pipenv install
```

## Run

```powershell
py -m pipenv run jupyter notebook woon_match_ml.ipynb
```

Or open the notebook in VS Code and choose the `woon_match_ml` kernel.

## Files

- `data/properties_amsterdam.jsonl.gz`: the Amsterdam adverts from the Kaggle dataset
- `data/labels_450.xlsx`: all hand labels in one file (the first 50 + the 400)
- `data/source_labels/`: the original label files, plus the labelling notes
- `outputs/`: results, confusion matrices, and the labels for all adverts
