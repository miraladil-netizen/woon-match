# Woon Match – ML part

Two notebooks:

- `woon_match_ml.ipynb` labels every Amsterdam advert for registration, amenities, peaceful and view. For each label it compares word rules, logistic regression and a random forest, and uses the best one. Length of stay is taken from the availability field.
- `woon_match_rent.ipynb` estimates the rent of every advert ("what similar homes ask"). It compares the median rent by home type and postcode area with linear regression and gradient boosting, on the facts only and on the facts plus the advert text, and checks the result against the old estimate on the website.

## Setup (once)

```powershell
py -m pip install --user pipenv
py -m pipenv install
```

## Run

```powershell
py -m pipenv run jupyter notebook woon_match_ml.ipynb
py -m pipenv run jupyter notebook woon_match_rent.ipynb
```

Or open the notebook in VS Code and choose the `woon_match_ml` kernel.

## Files

- `data/properties_amsterdam.jsonl.gz`: the Amsterdam adverts from the Kaggle dataset
- `data/labels_450.xlsx`: all hand labels in one file (the first 50 + the 400)
- `data/source_labels/`: the original label files, plus the labelling notes
- `data/rent_estimates_package.csv`: the old rent estimate from the earlier Woon Match package, used only for the comparison
- `outputs/`: results, confusion matrices, and the labels for all adverts
- `outputs/rent_results.csv`, `outputs/rent_results_repeated_splits.csv`, `outputs/rent_residuals.png`, `outputs/rent_estimates_all_adverts.csv`: the rent notebook's results, residual plot and the estimate for every advert
