import React, { Component } from "react";
import * as d3 from "d3";

class InteractiveStreamGraph extends Component {
  constructor(props) {
    super(props);
    this.svgRef = React.createRef();
    this.tooltipDiv = null;
  }

  componentDidUpdate() {
    const chartData = this.props.csvData;

    // Don't render if data is empty
    if (!chartData || chartData.length === 0) {
      // Also clear any previous drawing
      const svg = d3.select(this.svgRef.current);
      svg.selectAll("*").remove();
      return;
    }

    // Sort data by date just in case
    const data = [...chartData].sort((a, b) => a.Date - b.Date);

    // Define the LLM model names to visualize
    const llmModels = ["GPT-4", "Gemini", "PaLM-2", "Claude", "LLaMA-3.1"];

    // Fixed colors required in the assignment
    const colors = {
      "GPT-4": "#e41a1c",
      Gemini: "#377eb8",
      "PaLM-2": "#4daf4a",
      Claude: "#984ea3",
      "LLaMA-3.1": "#ff7f00",
    };

    // Create / reuse tooltip div for mini bar chart
    if (!this.tooltipDiv) {
      this.tooltipDiv = d3
        .select("body")
        .append("div")
        .attr("class", "mini-tooltip")
        .style("position", "absolute")
        .style("pointer-events", "none")
        .style("background", "white")
        .style("border", "1px solid #ccc")
        .style("padding", "8px")
        .style("border-radius", "4px")
        .style("box-shadow", "0 2px 6px rgba(0,0,0,0.25)")
        .style("opacity", 0);
    }

    // Basic SVG + margins
    const svg = d3.select(this.svgRef.current);
    svg.selectAll("*").remove(); // clear previous drawing

    const margin = { top: 40, right: 150, bottom: 40, left: 50 };
    const svgWidth = +svg.attr("width") || 600;
    const svgHeight = +svg.attr("height") || 500;

    const width = svgWidth - margin.left - margin.right;
    const height = svgHeight - margin.top - margin.bottom;

    const g = svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // X scale (time)
    const x = d3
      .scaleTime()
      .domain(d3.extent(data, (d) => d.Date))
      .range([0, width]);

    // Stack generator for streamgraph
    const stack = d3
      .stack()
      .keys(llmModels)
      .offset(d3.stackOffsetWiggle)
      .order(d3.stackOrderInsideOut);

    const series = stack(data);

    // Y scale based on stacked data
    const yMin = d3.min(series, (layer) => d3.min(layer, (d) => d[0]));
    const yMax = d3.max(series, (layer) => d3.max(layer, (d) => d[1]));

    const y = d3.scaleLinear().domain([yMin, yMax]).range([height, 0]);

    // Area generator for each stream
    const area = d3
      .area()
      .x((d) => x(d.data.Date))
      .y0((d) => y(d[0]))
      .y1((d) => y(d[1]))
      .curve(d3.curveCatmullRom);

    // Draw the stacked areas (streamgraph)
    const layerGroups = g
      .selectAll(".layer")
      .data(series, (d) => d.key)
      .enter()
      .append("path")
      .attr("class", "layer")
      .attr("d", area)
      .attr("fill", (d) => colors[d.key])
      .attr("stroke", "none")
      .attr("opacity", 0.9)
      .style("cursor", "pointer");

    // X-axis at bottom with month labels
    const xAxis = d3
      .axisBottom(x)
      .ticks(d3.timeMonth.every(1))
      .tickFormat(d3.timeFormat("%b"));

    g.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(xAxis)
      .selectAll("text")
      .style("font-size", "10px");

    // Optional y-axis (can be omitted visually for cleaner streamgraph)
    // const yAxis = d3.axisLeft(y);
    // g.append("g").call(yAxis);

    // Legend: order follows the order of layers in the streamgraph
    const legendOrder = series.map((s) => s.key);

    const legend = svg
      .append("g")
      .attr(
        "transform",
        `translate(${margin.left + width + 20},${margin.top + 40})`
      );

    legendOrder.forEach((name, i) => {
      const row = legend.append("g").attr("transform", `translate(0,${i * 24})`);

      row
        .append("rect")
        .attr("width", 18)
        .attr("height", 18)
        .attr("fill", colors[name]);

      row
        .append("text")
        .attr("x", 24)
        .attr("y", 9)
        .attr("dy", "0.35em")
        .style("font-size", "12px")
        .text(name);
    });

    // Tooltip behavior: mini bar chart for hovered model
    const tooltip = this.tooltipDiv;

    const showMiniChart = (event, layer) => {
      const modelName = layer.key;

      // Position tooltip near mouse cursor
      tooltip
        .style("opacity", 1)
        .style("left", event.pageX + 15 + "px")
        .style("top", event.pageY + 15 + "px");

      // Clear previous content
      tooltip.selectAll("*").remove();

      // Title
      tooltip
        .append("div")
        .style("font-weight", "bold")
        .style("margin-bottom", "4px")
        .text(modelName);

      const miniWidth = 220;
      const miniHeight = 140;
      const mMargin = { top: 20, right: 10, bottom: 30, left: 35 };

      const miniSvg = tooltip
        .append("svg")
        .attr("width", miniWidth)
        .attr("height", miniHeight);

      // Data for this model: [{date, value}, ...]
      const modelData = data.map((d) => ({
        date: d.Date,
        value: d[modelName],
      }));

      const xMini = d3
        .scaleBand()
        .domain(modelData.map((d) => d.date))
        .range([mMargin.left, miniWidth - mMargin.right])
        .padding(0.1);

      const yMini = d3
        .scaleLinear()
        .domain([0, d3.max(modelData, (d) => d.value)])
        .nice()
        .range([miniHeight - mMargin.bottom, mMargin.top]);

      const xAxisMini = d3
        .axisBottom(xMini)
        .tickFormat(d3.timeFormat("%b"))
        .tickSizeOuter(0);

      const yAxisMini = d3
        .axisLeft(yMini)
        .ticks(4)
        .tickSizeOuter(0);

      // Bars
      miniSvg
        .selectAll("rect")
        .data(modelData)
        .enter()
        .append("rect")
        .attr("x", (d) => xMini(d.date))
        .attr("y", (d) => yMini(d.value))
        .attr("width", xMini.bandwidth())
        .attr("height", (d) => miniHeight - mMargin.bottom - yMini(d.value))
        .attr("fill", colors[modelName]);

      // Axes
      miniSvg
        .append("g")
        .attr(
          "transform",
          `translate(0,${miniHeight - mMargin.bottom})`
        )
        .call(xAxisMini)
        .selectAll("text")
        .style("font-size", "8px");

      miniSvg
        .append("g")
        .attr("transform", `translate(${mMargin.left},0)`)
        .call(yAxisMini)
        .selectAll("text")
        .style("font-size", "8px");
    };

    const hideMiniChart = () => {
      tooltip.style("opacity", 0);
    };

    // Attach mouse events
    layerGroups
      .on("mousemove", showMiniChart)
      .on("mouseover", showMiniChart)
      .on("mouseout", hideMiniChart);
  }

  render() {
    // SVG size matches the assignment examples
    return (
      <svg
        ref={this.svgRef}
        width={600}
        height={500}
        className="svg_parent"
      ></svg>
    );
  }
}

export default InteractiveStreamGraph;
