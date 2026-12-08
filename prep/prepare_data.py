# Needs: pandas  (pip install pandas)

import os
import sys

import pandas as pd

raw_dir = sys.argv[1]
out_dir = sys.argv[2]
os.makedirs(out_dir, exist_ok=True)


def load(name):
    return pd.read_csv(os.path.join(raw_dir, name), na_values="\\N")


races = load("races.csv")
results = load("results.csv")
drivers = load("drivers.csv")
constructors = load("constructors.csv")
circuits = load("circuits.csv")

# Driver-level results: grid slot vs. finishing position
res = results.merge(races[["raceId", "year", "circuitId"]], on="raceId")
res = res[res["grid"] > 0]  # grid 0 = started from the pit lane, no real grid slot
res["finish"] = res["position"].fillna(0).astype(int)  # 0 = did not finish (DNF)
res["grid"] = res["grid"].astype(int)

slim = res[["raceId", "year", "circuitId", "grid", "finish"]]
slim.to_csv(os.path.join(out_dir, "results.csv"), index=False)

# Race-level table - who won and from where
drivers["name"] = drivers["forename"] + " " + drivers["surname"]
# (in the 1950s, keep one winner per race because two drivers sometimes shared a car)
winners = results[results["positionOrder"] == 1].drop_duplicates("raceId")[["raceId", "driverId", "constructorId", "grid"]]
winners = winners.merge(drivers[["driverId", "name"]], on="driverId")
winners = winners.merge(constructors[["constructorId", "name"]].rename(columns={"name": "team"}),
                        on="constructorId")

poles = results[results["grid"] == 1].drop_duplicates("raceId")[["raceId", "driverId"]].merge(drivers[["driverId", "name"]], on="driverId")
poles = poles.rename(columns={"name": "pole"})[["raceId", "pole"]]

# Average |grid - finish| for classified finishers
fin = res[res["finish"] > 0].copy()
fin["change"] = (fin["grid"] - fin["finish"]).abs()
churn = fin.groupby("raceId")["change"].mean().rename("avgChange").reset_index()
starters = res.groupby("raceId").size().rename("starters").reset_index()
dnfs = res[res["finish"] == 0].groupby("raceId").size().rename("dnfs").reset_index()

race_table = (races[["raceId", "year", "round", "name", "date", "circuitId"]]
              .merge(circuits[["circuitId", "name"]].rename(columns={"name": "circuit"}), on="circuitId")
              .merge(winners.rename(columns={"name": "winner", "grid": "winnerGrid"})
                     [["raceId", "winner", "team", "winnerGrid"]], on="raceId", how="left")
              .merge(poles, on="raceId", how="left")
              .merge(churn, on="raceId", how="left")
              .merge(starters, on="raceId", how="left")
              .merge(dnfs, on="raceId", how="left"))
race_table["dnfs"] = race_table["dnfs"].fillna(0).astype(int)
race_table["avgChange"] = race_table["avgChange"].round(2)
race_table = race_table.sort_values(["year", "round"])
race_table.to_csv(os.path.join(out_dir, "races.csv"), index=False)

# Season-level metrics
valid = race_table[race_table["winnerGrid"] > 0] 
seasons = valid.groupby("year").agg(
    races=("raceId", "count"),
    poleWinPct=("winnerGrid", lambda g: round(100 * (g == 1).mean(), 1)),
).reset_index()
season_churn = fin.groupby("year")["change"].mean().round(2).rename("avgChange").reset_index()
seasons = seasons.merge(season_churn, on="year")
seasons.to_csv(os.path.join(out_dir, "seasons.csv"), index=False)

# 4. Circuits for the dropdown
counts = races.groupby("circuitId").size().rename("races").reset_index()
circ = circuits[["circuitId", "name", "country"]].merge(counts, on="circuitId")
circ = circ[circ["races"] >= 5].sort_values("name")
circ.to_csv(os.path.join(out_dir, "circuits.csv"), index=False)

print("Done. Wrote", len(seasons), "seasons and", len(race_table), "races.")
