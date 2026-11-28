# Dataset licence

The code in this repository is under the MIT licence (see `LICENSE`). The dataset is separate.

## Resort facts

Names, cantons, allowed status, hours, fees, tour nights, notes, and the source list are compiled from the cited pages. That compilation is licensed under [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).

Attribute the dataset as "Pistentouren-Atlas CH" and link to this repository. Do not present an unverified value as if this project had checked it.

Facts are recorded only when a cited page states them. `unknown` means the cited pages do not state that fact. It does not mean the resort forbids or allows the activity.

## OpenStreetMap

Coordinates taken from OpenStreetMap, and every ascent geometry (`piste:type=skitour`), are **© OpenStreetMap contributors** and licensed under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). See [openstreetmap.org/copyright](https://www.openstreetmap.org/copyright).

Those geometries are **not** licensed under CC BY 4.0. They are kept out of the resort YAML. The build writes them to `docs/data/ascent-routes.geojson`, and each point in `docs/data/resorts.geojson` carries `coordinate_license`. When that value is `ODbL`, the point geometry is OpenStreetMap data.

A raw Overpass response, if present under `data/overpass/`, is the same ODbL extract.
