var seasons, races, results, circuits; 
var yearRange = [1950, 2024];
var selectedCircuit = "all";
var selectedSeason = 2024;
var selectedRaceId = 1141;

var tooltip = d3.select("#tooltip");

// Annotations
var ruleChanges = [
    { year: 1994, text: "Refuelling returns", row: 0, about: "Pit-stop strategy lets drivers pass in the pits instead of on track." },
    { year: 2010, text: "Refuelling banned", row: 0, about: "Cars start on full tanks, so fewer strategy swings." },
    { year: 2011, text: "DRS overtaking aid", row: 1, about: "A flap in the rear wing opens on straights to help the chasing car pass." },
    { year: 2014, text: "Hybrid engines", row: 2, about: "Mercedes dominates the new turbo-hybrid era." },
    { year: 2022, text: "Cars redesigned", row: 0, about: "Ground-effect cars meant to let drivers follow each other closely." }
];

// Tooltip helpers
function showTooltip(html) {
    tooltip.html(html)
        .style("opacity", 1)
        .style("left", (d3.event.pageX + 12) + "px")
        .style("top", (d3.event.pageY - 10) + "px");
}
function hideTooltip() {
    tooltip.style("opacity", 0);
}

// Load and compile data
Promise.all([
    d3.csv("data/seasons.csv"),
    d3.csv("data/races.csv"),
    d3.csv("data/results.csv"),
    d3.csv("data/circuits.csv")
]).then(function (files) {
    seasons = files[0];
    races = files[1];
    results = files[2];
    circuits = files[3];

    seasons.forEach(function (d) {
        d.year = +d.year;
        d.races = +d.races;
        d.poleWinPct = +d.poleWinPct;
        d.avgChange = +d.avgChange;
    });
    races.forEach(function (d) {
        d.raceId = +d.raceId;
        d.year = +d.year;
        d.round = +d.round;
        d.winnerGrid = +d.winnerGrid;
        d.avgChange = d.avgChange === "" ? null : +d.avgChange;
        d.starters = +d.starters;
        d.dnfs = +d.dnfs;
    });
    results.forEach(function (d) {
        d.raceId = +d.raceId;
        d.year = +d.year;
        d.grid = +d.grid;
        d.finish = +d.finish;   // 0 means did not finish
    });

    setUpLineChart();
    setUpHeatmap();
    setUpSeasonStrip();

    updateLineChart();
    updateHeatmap();
    updateSeasonStrip();
    selectRace(races.find(function (r) { return r.raceId === selectedRaceId; }));
});



// View 1 - Season line chart with annotations and a brush
var line = {};

function setUpLineChart() {
    var svg = d3.select("#lineChart");
    var pad = { t: 70, r: 100, b: 40, l: 60 };
    line.w = +svg.attr("width") - pad.l - pad.r;
    line.h = +svg.attr("height") - pad.t - pad.b;

    line.g = svg.append("g").attr("transform", "translate(" + pad.l + "," + pad.t + ")");

    line.x = d3.scaleLinear().domain([1949.5, 2024.5]).range([0, line.w]);
    line.y = d3.scaleLinear().range([line.h, 0]);

    line.g.append("g").attr("class", "axis")
        .attr("transform", "translate(0," + line.h + ")")
        .call(d3.axisBottom(line.x).tickFormat(d3.format("d")).ticks(15));
    line.g.append("text").attr("class", "axis-label")
        .attr("transform", "rotate(-90)")
        .attr("x", -line.h / 2).attr("y", -45)
        .attr("text-anchor", "middle")
        .text("Avg. places changed per finisher");

    // Annotations for rule changes
    var rowY = [-58, -42, -26];
    var ann = line.g.selectAll(".annotation")
        .data(ruleChanges)
        .enter().append("g")
        .attr("class", "annotation")
        .attr("transform", function (d) { return "translate(" + line.x(d.year) + ",0)"; })
        .on("mouseover", function (d) {
            showTooltip("<b>" + d.year + ": " + d.text + "</b><br/>" + d.about);
        })
        .on("mouseout", hideTooltip);
    ann.append("line")
        .attr("y1", function (d) { return rowY[d.row] + 4; })
        .attr("y2", line.h);
    ann.append("text")
        .attr("x", 3)
        .attr("y", function (d) { return rowY[d.row]; })
        .html(function (d) { return '<tspan class="year">' + d.year + "</tspan> " + d.text; });

    // Brush sits under the dots
    line.brush = d3.brushX()
        .extent([[0, 0], [line.w, line.h]])
        .on("end", brushEnded);
    line.brushG = line.g.append("g").attr("class", "brush").call(line.brush);

    // Three to clear the brush - button, double-clicking, or Esc key
    d3.select("#clearBrush").on("click", clearBrush);
    line.brushG.on("dblclick", clearBrush);
    d3.select(window).on("keydown.brush", function () {
        if (d3.event.key === "Escape") { clearBrush(); }
    });

    line.rawPath = line.g.append("path").attr("class", "raw-line");
    line.dotsG = line.g.append("g");

    // t axis, gridlines, season line
    line.y.domain([0, 8]);
    line.g.insert("g", ":first-child").attr("class", "gridline")
        .call(d3.axisLeft(line.y).ticks(8).tickSize(-line.w).tickFormat(""));
    line.g.append("g").attr("class", "axis")
        .call(d3.axisLeft(line.y).ticks(8));

    var lineGen = d3.line()
        .x(function (d) { return line.x(d.year); })
        .y(function (d) { return line.y(d.value); });
    var points = seasons.map(function (d) { return { year: d.year, value: d.avgChange }; });
    line.rawPath.datum(points).attr("d", lineGen);

}

// Remove the brush
function clearBrush() {
    line.brushG.call(line.brush.move, null);
}

// When the brush is released
function brushEnded() {
    var sel = d3.event.selection;
    if (sel === null) {
        yearRange = [1950, 2024];
    } else {
        yearRange = [Math.ceil(line.x.invert(sel[0])), Math.floor(line.x.invert(sel[1]))];
        if (yearRange[1] < yearRange[0]) { yearRange = [yearRange[0], yearRange[0]]; }
    }
    // Show only while a range is selected
    d3.select("#brushControls").classed("active", sel !== null);
    d3.select("#brushStatus").text(sel === null ? "" :
        "Selected: " + (yearRange[0] === yearRange[1] ? yearRange[0] : yearRange[0] + "–" + yearRange[1]));
    updateLineChart();
    updateHeatmap();
}

function updateLineChart() {
    // Season dots
    var dots = line.dotsG.selectAll(".season-dot").data(seasons, function (d) { return d.year; });

    dots.enter().append("circle")
        .attr("class", "season-dot")
        .attr("r", 5)
        .attr("cx", function (d) { return line.x(d.year); })
        .attr("cy", function (d) { return line.y(d.avgChange); })
        .on("mouseover", function (d) {
            showTooltip("<b>" + d.year + " season</b> (" + d.races + " races)<br/>" +
                "Avg. places changed per finisher: <b>" + d.avgChange.toFixed(1) + "</b><br/>" +
                "Won from pole: " + d.poleWinPct + "% of races" +
                "<br/><i>Click to see this season's races</i>");
        })
        .on("mouseout", hideTooltip)
        .on("click", function (d) { changeSeason(d.year); })
        .merge(dots)
        .classed("outside", function (d) { return d.year < yearRange[0] || d.year > yearRange[1]; })
        .classed("selected", function (d) { return d.year === selectedSeason; });

    dots.exit().remove();
}


// View 2 - heatmap
var heat = {};
var MAX_POS = 20;

function setUpHeatmap() {
    var svg = d3.select("#heatmap");
    var pad = { t: 46, r: 10, b: 10, l: 52 };
    heat.w = +svg.attr("width") - pad.l - pad.r;
    heat.h = +svg.attr("height") - pad.t - pad.b;
    heat.g = svg.append("g").attr("transform", "translate(" + pad.l + "," + pad.t + ")");

    // Columns 1-20 and DNF
    var cols = d3.range(1, MAX_POS + 1).map(String).concat(["DNF"]);
    var rows = d3.range(1, MAX_POS + 1);

    heat.x = d3.scaleBand().domain(cols).range([0, heat.w]).paddingInner(0.05);
    heat.y = d3.scaleBand().domain(rows).range([0, heat.h]).paddingInner(0.05);

    // One hue
    heat.color = d3.scaleSequential(d3.interpolateRgb("#fdeceb", "#8a0b0b")).domain([0, 40]).clamp(true);

    heat.g.append("g").attr("class", "axis").call(d3.axisTop(heat.x).tickSize(0)).select(".domain").remove();
    heat.g.append("g").attr("class", "axis").call(d3.axisLeft(heat.y).tickSize(0)
        .tickFormat(function (d) { return "P" + d; })).select(".domain").remove();

    heat.g.append("text").attr("class", "axis-label")
        .attr("x", heat.w / 2).attr("y", -28).attr("text-anchor", "middle")
        .text("Finishing position →");
    heat.g.append("text").attr("class", "axis-label")
        .attr("transform", "rotate(-90)")
        .attr("x", -heat.h / 2).attr("y", -38).attr("text-anchor", "middle")
        .text("← Starting position (grid)");

    // Build
    heat.cells = [];
    rows.forEach(function (r) {
        cols.forEach(function (c) {
            heat.cells.push({ grid: r, finish: c, count: 0, pct: 0, rowTotal: 0 });
        });
    });

    heat.cellG = heat.g.append("g");

    // Diagonal
    heat.g.append("line").attr("class", "diag")
        .attr("x1", heat.x("1")).attr("y1", heat.y(1))
        .attr("x2", heat.x(String(MAX_POS)) + heat.x.bandwidth()).attr("y2", heat.y(MAX_POS) + heat.y.bandwidth());

    // Circuit dropdown
    var select = d3.select("#circuitSelect");
    select.selectAll("option.circuit")
        .data(circuits)
        .enter().append("option")
        .attr("class", "circuit")
        .attr("value", function (d) { return d.circuitId; })
        .text(function (d) { return d.name + " (" + d.country + ")"; });
    select.on("change", function () {
        selectedCircuit = this.value;
        updateHeatmap();
    });

    // Reset button clears the brush
    d3.select("#resetYears").on("click", clearBrush);

    drawHeatLegend();
}

// Color legend
function drawHeatLegend() {
    var svg = d3.select("#heatLegend").append("svg").attr("width", 560).attr("height", 44);
    var grad = svg.append("defs").append("linearGradient").attr("id", "heatGrad");
    d3.range(0, 1.01, 0.1).forEach(function (s) {
        grad.append("stop").attr("offset", (s * 100) + "%").attr("stop-color", heat.color(s * 40));
    });
    svg.append("text").attr("x", 52).attr("y", 12).attr("class", "axis-label")
        .text("Share of drivers from that grid slot who finished there");
    svg.append("rect").attr("x", 52).attr("y", 18).attr("width", 240).attr("height", 10)
        .style("fill", "url(#heatGrad)");
    var legendScale = d3.scaleLinear().domain([0, 40]).range([52, 292]);
    svg.append("g").attr("class", "axis").attr("transform", "translate(0,28)")
        .call(d3.axisBottom(legendScale).ticks(4).tickSize(3).tickFormat(function (v) {
            return v === 40 ? "40%+" : v + "%";
        }));
}

function updateHeatmap() {
    // Filter driver results by year range and circuit
    var filtered = results.filter(function (d) {
        return d.year >= yearRange[0] && d.year <= yearRange[1] &&
            (selectedCircuit === "all" || String(d.circuitId) === selectedCircuit);
    });

    // Count each (grid, finish) and grid row
    var counts = {}, rowTotals = {};
    filtered.forEach(function (d) {
        if (d.grid > MAX_POS) { return; }
        var col = d.finish === 0 ? "DNF" : String(d.finish);
        counts[d.grid + "-" + col] = (counts[d.grid + "-" + col] || 0) + 1;
        rowTotals[d.grid] = (rowTotals[d.grid] || 0) + 1;
    });
    heat.cells.forEach(function (c) {
        c.count = counts[c.grid + "-" + c.finish] || 0;
        c.rowTotal = rowTotals[c.grid] || 0;
        c.pct = c.rowTotal > 0 ? 100 * c.count / c.rowTotal : 0;
    });

    // Update cells
    var cells = heat.cellG.selectAll(".cell").data(heat.cells, function (d) { return d.grid + "-" + d.finish; });

    cells.enter().append("rect")
        .attr("class", "cell")
        .attr("x", function (d) { return heat.x(d.finish) + (d.finish === "DNF" ? 4 : 0); })
        .attr("y", function (d) { return heat.y(d.grid); })
        .attr("width", heat.x.bandwidth())
        .attr("height", heat.y.bandwidth())
        .on("mouseover", function (d) {
            var where = d.finish === "DNF" ? "did not finish" : "finished P" + d.finish;
            showTooltip("<b>Started P" + d.grid + ", " + where + "</b><br/>" +
                d.count.toLocaleString() + " of " + d.rowTotal.toLocaleString() + " starts (" + d.pct.toFixed(1) + "%)");
        })
        .on("mouseout", hideTooltip)
        .merge(cells)
        .transition().duration(500)
        .attr("fill", function (d) { return d.count === 0 ? "#f6f6f6" : heat.color(d.pct); });

    // Update the subtitle and annotation
    var circuitName = selectedCircuit === "all" ? "all circuits" :
        circuits.find(function (c) { return c.circuitId === selectedCircuit; }).name;
    var yearsText = yearRange[0] === yearRange[1] ? yearRange[0] : yearRange[0] + "–" + yearRange[1];
    d3.select("#heatSubtitle").html("Each row is a grid place. The color shows where those drivers ended up. " +
        "Showing <b>" + yearsText + "</b> at <b>" + circuitName + "</b>.");

    // 1950s doulble winner issue handled
    var seen = {};
    var winners = filtered.filter(function (d) {
        if (d.finish !== 1 || seen[d.raceId]) { return false; }
        seen[d.raceId] = true;
        return true;
    });
    var nRaces = winners.length;
    if (nRaces === 0) {
        d3.select("#heatSummary").html("No races match this filter. Try a wider year range.");
        return;
    }
    var poleWins = winners.filter(function (d) { return d.grid === 1; }).length;
    var backWins = winners.filter(function (d) { return d.grid >= 10; }).length;

    d3.select("#heatSummary").html(
        "The pole sitter won <b>" + Math.round(100 * poleWins / nRaces) + "%</b> of " + nRaces + " races. " +
        "Only <b>" + backWins + "</b> " + (backWins === 1 ? "race was" : "races were") + " won from P10 or lower.");
}



// View 3: One season
var strip = {};

function setUpSeasonStrip() {
    var svg = d3.select("#seasonStrip");
    var pad = { t: 14, r: 14, b: 36, l: 46 };
    strip.w = +svg.attr("width") - pad.l - pad.r;
    strip.h = +svg.attr("height") - pad.t - pad.b;
    strip.g = svg.append("g").attr("transform", "translate(" + pad.l + "," + pad.t + ")");

    strip.x = d3.scaleLinear().range([0, strip.w]);
    strip.y = d3.scaleLinear().range([0, strip.h]);

    strip.xAxisG = strip.g.append("g").attr("class", "axis").attr("transform", "translate(0," + strip.h + ")");
    strip.yAxisG = strip.g.append("g").attr("class", "axis");
    strip.g.append("text").attr("class", "axis-label")
        .attr("x", strip.w / 2).attr("y", strip.h + 30).attr("text-anchor", "middle")
        .text("Round of the season");
    strip.g.append("text").attr("class", "axis-label")
        .attr("transform", "rotate(-90)")
        .attr("x", -strip.h / 2).attr("y", -34).attr("text-anchor", "middle")
        .text("Winner's grid position");
    strip.dotsG = strip.g.append("g");

    // Season dropdown
    var years = seasons.map(function (d) { return d.year; }).reverse();
    d3.select("#seasonSelect").selectAll("option")
        .data(years)
        .enter().append("option")
        .attr("value", function (d) { return d; })
        .text(function (d) { return d; });
    d3.select("#seasonSelect")
        .property("value", selectedSeason)
        .on("change", function () { changeSeason(+this.value); });
}

function updateSeasonStrip() {
    var seasonRaces = races.filter(function (r) { return r.year === selectedSeason; });

    var maxGrid = Math.max(10, d3.max(seasonRaces, function (r) { return r.winnerGrid; }));
    strip.x.domain([0.5, seasonRaces.length + 0.5]);
    strip.y.domain([0.5, maxGrid + 0.5]);

    var t = d3.transition().duration(600);
    strip.xAxisG.transition(t).call(d3.axisBottom(strip.x).ticks(seasonRaces.length).tickFormat(d3.format("d")));
    // Always show P1
    var step = maxGrid > 12 ? 5 : 2;
    var ticks = d3.range(1, maxGrid + 1).filter(function (v) { return v === 1 || v % step === 0; });
    strip.yAxisG.transition(t).call(d3.axisLeft(strip.y).tickValues(ticks)
        .tickFormat(function (v) { return "P" + v; }));
    var dots = strip.dotsG.selectAll(".race-dot").data(seasonRaces, function (d) { return d.raceId; });

    dots.exit().transition(t).attr("r", 0).remove();

    dots.enter().append("circle")
        .attr("r", 0)
        .attr("cx", function (d) { return strip.x(d.round); })
        .attr("cy", function (d) { return strip.y(d.winnerGrid); })
        .on("mouseover", function (d) {
            showTooltip("<b>" + d.name + "</b><br/>" + d.winner + " won from P" + d.winnerGrid);
        })
        .on("mouseout", hideTooltip)
        .on("click", selectRace)
        .merge(dots)
        .attr("class", function (d) {
            return "race-dot " + (d.winnerGrid === 1 ? "pole" : "notpole") +
                (d.raceId === selectedRaceId ? " selected" : "");
        })
        .transition(t)
        .attr("r", 7)
        .attr("cx", function (d) { return strip.x(d.round); })
        .attr("cy", function (d) { return strip.y(d.winnerGrid); });
}

// When the season dropdown or by clicking a season dot
function changeSeason(year) {
    selectedSeason = year;
    d3.select("#seasonSelect").property("value", year);
    updateLineChart();
    updateSeasonStrip();

    var seasonRaces = races.filter(function (r) { return r.year === year && r.avgChange !== null; });
    var wildest = seasonRaces.sort(function (a, b) { return b.avgChange - a.avgChange; })[0];
    if (wildest) { selectRace(wildest); }
}

// When a race dot is clicked
function selectRace(race) {
    selectedRaceId = race.raceId;
    strip.dotsG.selectAll(".race-dot").classed("selected", function (d) { return d.raceId === selectedRaceId; });
    showRaceDetails(race);
}

function showRaceDetails(r) {
    d3.select("#dName").text(r.year + " " + r.name);
    d3.select("#dDate").text(r.date);
    d3.select("#dCircuit").text(r.circuit);
    d3.select("#dWinner").text(r.winner + " (" + r.team + ")");
    d3.select("#dGrid").text(r.winnerGrid > 0 ? "P" + r.winnerGrid : "Pit lane");
    d3.select("#dPole").text(r.pole || "-");
    d3.select("#dChange").text(r.avgChange === null ? "-" : r.avgChange.toFixed(1) +
        " (season average " + seasons.find(function (s) { return s.year === r.year; }).avgChange.toFixed(1) + ")");
    d3.select("#dDnf").text(r.dnfs + " of " + r.starters + " starters");
}
