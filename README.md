# Is F1 Decided Before the Race Starts?

An interactive web page that looks at 1,125 Formula 1 races (1950-2024) and  looks at two questions:
1. How much does a driver's starting position decide where they finish the race?
2. Did the rule changes
mean to make overtaking easier actually work?

## Accessing the Viz

You need to open it through a local web server. To do that...

1. Unzip the folder and open a terminal in it (the folder that contains `index.html`).
2. Type this and press Enter:
   ```
   python -m http.server 8000
   ```

   For a Mac:
   ```
   python3 -m http.server 8000
   ```
3. Open **http://localhost:8000** in Chrome or Firefox. You need to be online/connected to wifi for the page to work. 


## Breakdown

1. **Season trend (top chart).** Each dot represents one season. It shows the average number of positions drivers gained or lost between their first (start) and final (finish) positions. Dashed lines mark where rules changed (hover over a label to see what changed). To choose a range of years, click and drag on the chart and the heatmap below will update. Clear this selection by double-clicking the chart or hitting Esc or clicking "Clear selection." Click a dot to see the season the viz #3.
2. **Heatmap.** Each row is a start position, each column is a finish position (DNF = did not finish). Darker squares mean more frequent results. Use the year range and dropdown from the top chart to narrow things down. Hover your mouse over a square to get the exact numbers. There is a red box for a quick summary/annotation.
3. **Season races.** Select a season in the drop-down (or click a dot on the top chart). Each dot is a race, visualized by the winner's grid position. Red dots are wins from pole position (the driver started first on the grid). Click on a dot to see information on that race.

## Contents

- `index.html`: the web page
- `style.css`: colors and layout
- `images/f1logo.webp`: the F1 logo
- `main.js`: the code
- `data/seasons.csv`: season summaries
- `data/results.csv`: driver positions
- `data/races.csv`: race summaries
- `data/circuits.csv`: tracks
- `data/raw/`: the original data files before cleaning
- `prep/prepare_data.py`: the script that cleans the data

## The Data

The data is the "Formula 1 World Championship (1950 - 2024)" dataset on Kaggle by Rohan Rao
(https://www.kaggle.com/datasets/rohanrao/formula-1-world-championship-1950-2020).

The original files are in `data/raw/`. There is a python script that cleans them up into
smaller files in `data/`, and are what the page uses. You don't need to do this to view the page because it is already done, but if
you want to rebuild the data yourself, run two commands from the project folder:
```
pip install pandas
python prep/prepare_data.py data/raw data
```


