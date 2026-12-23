const csvUrl = "https://docs.google.com/spreadsheets/d/e/2PACX-1vT6NKhC-Idx4r1zNiKnAx-ByJkTRNh8hRWsiuL7BHiZQ_KqYuW98LQghdC0gDc4xQQdizWYDo5VGxIB/pub?gid=1124066259&single=true&output=csv";
const pageSize = 30;
const defaultColumns = new Set([
  "Watched Date",
  "Movie Title",
  "Michelle Name",
  "Genres",
  "My Rating",
  "Movie Vote Count",
  "Movie Release Date"
]);
const numericColumns = new Set([
  "Order",
  "Movie Vote Count",
  "Michelle Popularity",
  "Movie Popularity",
  "Movie Vote Average",
  "My Rating",
  "michelle ID",
  "Movie ID"
]);
const columnLabels = {
  "Watched Date": "Watched date",
  "Movie Title": "Movie",
  "Michelle Name": "Michelle",
  "Genres": "Genres",
  "Order": "Order",
  "Movie Vote Count": "Reviews / votes",
  "Movie Release Date": "Release date",
  "My Rating": "My rating",
  "My Review": "My review",
  "Character": "Character",
  "Michelle Popularity": "Michelle popularity",
  "Movie Popularity": "Movie popularity",
  "Movie Vote Average": "Movie rating",
  "Original Language": "Language",
  "Overview": "Description",
  "michelle ID": "Michelle ID",
  "Movie ID": "Movie ID"
};
const sortOptions = {
  "watched-desc": { column: "Watched Date", direction: -1 },
  "watched-asc": { column: "Watched Date", direction: 1 },
  "rating-desc": { column: "My Rating", direction: -1 },
  "rating-asc": { column: "My Rating", direction: 1 },
  "reviews-desc": { column: "Movie Vote Count", direction: -1 },
  "reviews-asc": { column: "Movie Vote Count", direction: 1 },
  "release-desc": { column: "Movie Release Date", direction: -1 },
  "release-asc": { column: "Movie Release Date", direction: 1 }
};
const searchInput = document.querySelector("#movie-search");
const movieOptions = document.querySelector("#movie-options");
const statusSelect = document.querySelector("#watch-status");
const sortBySelect = document.querySelector("#sort-by");
const orderLimitInput = document.querySelector("#order-limit");
const minimumReviewsInput = document.querySelector("#minimum-reviews");
const watchedDateFromInput = document.querySelector("#watched-date-from");
const watchedDateToInput = document.querySelector("#watched-date-to");
const clearWatchedDateFromButton = document.querySelector("#clear-watched-date-from");
const clearWatchedDateToButton = document.querySelector("#clear-watched-date-to");
const genreFilter = document.querySelector("#genre-filter");
const michelleFilter = document.querySelector("#michelle-filter");
const michelleOptions = document.querySelector("#michelle-options");
const languageFilter = document.querySelector("#language-filter");
const summary = document.querySelector("#watchlist-summary");
const totalSummary = document.querySelector("#watchlist-total-summary");
const movieTable = document.querySelector(".movie-table");
const tableHeader = document.querySelector("#movie-table-header");
const tableBody = document.querySelector("#movie-table-body");
const pageStatus = document.querySelector("#watchlist-page-status");
const pageJumpForm = document.querySelector("#watchlist-page-form");
const pageJumpInput = document.querySelector("#watchlist-page-input");
const previousButton = document.querySelector("#watchlist-prev");
const nextButton = document.querySelector("#watchlist-next");
const columnOptions = document.querySelector("#column-options");
const resetColumnsButton = document.querySelector("#reset-columns");
const michellePieChart = document.querySelector("#michelle-pie-chart");
const michelleChartLegend = document.querySelector("#michelle-chart-legend");
const michelleChartStatus = document.querySelector("#michelle-chart-status");
const michelleChartTooltip = document.querySelector("#michelle-chart-tooltip");
const michelleChartDetails = document.querySelector("#michelle-chart-details");
const michelleChartModeButtons = document.querySelectorAll("[data-chart-mode]");

let movies = [];
let sourceColumns = [];
let visibleColumns = new Set(defaultColumns);
let currentPage = 1;
let michelleSuggestions = [];
let michelleChartMode = "count";

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  function finishField() {
    row.push(field);
    field = "";
  }

  function finishRow() {
    finishField();
    if (row.some(value => value !== "")) rows.push(row);
    row = [];
  }

  for (let i = 0; i < text.length; i += 1) {
    const character = text[i];
    if (quoted) {
      if (character === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field === "") {
      quoted = true;
    } else if (character === ",") {
      finishField();
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[i + 1] === "\n") i += 1;
      finishRow();
    } else {
      field += character;
    }
  }

  if (field !== "" || row.length > 0) finishRow();
  return rows;
}

function makeMovieCell(movie, column, descriptionId) {
  const cell = document.createElement("td");
  const value = movie.values[column] || "";

  if (column === "Watched Date") {
    cell.className = "watched-date-cell";
    cell.textContent = value || "To watch";
  } else if (column === "Movie Title") {
    const title = document.createElement("button");
    title.type = "button";
    title.className = "movie-title";
    title.textContent = value || "Untitled";
    title.setAttribute("aria-expanded", "false");
    title.setAttribute("aria-controls", descriptionId);
    cell.append(title);
  } else {
    if (column === "Overview") cell.className = "overview-cell";
    if (column === "My Review") cell.className = "my-review-cell";
    if (column === "My Rating" && value !== "") {
      const number = Number(value);
      cell.textContent = Number.isFinite(number)
        ? `${number.toLocaleString(undefined, { maximumFractionDigits: 2 })} / 5`
        : value;
    } else if (numericColumns.has(column) && value !== "") {
      const number = Number(value);
      cell.textContent = Number.isFinite(number)
        ? number.toLocaleString(undefined, { maximumFractionDigits: 3 })
        : value;
    } else {
      cell.textContent = column === "Genres" ? value.replace(/\|/g, " · ") : value || "-";
    }
  }

  return cell;
}

function getVisibleColumns() {
  return sourceColumns.filter(column => visibleColumns.has(column));
}

function getOptionalNumber(input) {
  if (input.value.trim() === "") return null;
  const value = Number(input.value);
  return Number.isFinite(value) ? Math.max(0, value) : null;
}

function renderColumnOptions() {
  const fragment = document.createDocumentFragment();
  const legend = document.createElement("legend");
  legend.textContent = "Spreadsheet columns (keep at least one visible)";
  fragment.append(legend);

  sourceColumns.forEach((column, index) => {
    const label = document.createElement("label");
    label.className = "column-option";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = `movie-column-${index}`;
    checkbox.dataset.column = column;
    checkbox.checked = visibleColumns.has(column);
    checkbox.addEventListener("change", () => {
      if (!checkbox.checked && visibleColumns.size === 1) {
        checkbox.checked = true;
        return;
      }
      if (checkbox.checked) visibleColumns.add(column);
      else visibleColumns.delete(column);
      renderMovies();
    });

    const name = document.createElement("span");
    name.textContent = columnLabels[column] || column;
    label.append(checkbox, name);
    fragment.append(label);
  });

  columnOptions.replaceChildren(fragment);
}

function getUniqueFilterValues(values) {
  const options = new Map();
  values.forEach(value => {
    const label = value.trim();
    const normalized = label.toLocaleLowerCase();
    if (label && !options.has(normalized)) options.set(normalized, label);
  });
  return [...options.entries()]
    .sort((first, second) => first[1].localeCompare(second[1], undefined, { sensitivity: "base" }))
    .map(([value, label]) => ({ value, label }));
}

function populateFilterOptions(select, values, allLabel) {
  const fragment = document.createDocumentFragment();
  const allOptions = document.createElement("option");
  allOptions.value = "";
  allOptions.textContent = allLabel;
  fragment.append(allOptions);
  getUniqueFilterValues(values).forEach(({ value, label }) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    fragment.append(option);
  });
  select.replaceChildren(fragment);
}

function renderFilterOptions() {
  const genres = [];
  movies.forEach(movie => genres.push(...(movie.values.Genres || "").split("|")));
  populateFilterOptions(genreFilter, genres, "All genres");
  populateFilterOptions(languageFilter, movies.map(movie => movie.values["Original Language"]), "All languages");
  const michelleByName = new Map();
  movies.forEach(movie => {
    const name = (movie.values["Michelle Name"] || "").trim();
    const normalizedName = name.toLocaleLowerCase();
    if (!normalizedName) return;

    const popularityText = (movie.values["Michelle Popularity"] || "").trim();
    const parsedPopularity = popularityText ? Number(popularityText) : null;
    const popularity = parsedPopularity !== null && Number.isFinite(parsedPopularity)
      ? parsedPopularity
      : null;
    const existing = michelleByName.get(normalizedName);
    if (!existing || (popularity !== null && (existing.popularity === null || popularity > existing.popularity))) {
      michelleByName.set(normalizedName, { name, popularity });
    }
  });
  michelleSuggestions = [...michelleByName.values()].sort((first, second) => {
    if (first.popularity === null && second.popularity !== null) return 1;
    if (second.popularity === null && first.popularity !== null) return -1;
    return (second.popularity ?? 0) - (first.popularity ?? 0)
      || first.name.localeCompare(second.name, undefined, { sensitivity: "base" });
  });
  updateMichelleSuggestions();
}

function renderAutocompleteOptions(input, list, values) {
  const fragment = document.createDocumentFragment();
  values.forEach((value, index) => {
    const option = document.createElement("div");
    option.id = `${list.id}-option-${index}`;
    option.className = "watchlist-suggestion-option";
    option.setAttribute("role", "option");
    option.dataset.value = value;
    option.setAttribute("aria-selected", "false");
    option.textContent = value;
    fragment.append(option);
  });
  list.replaceChildren(fragment);
  const expanded = document.activeElement === input && values.length > 0;
  const inputBounds = input.getBoundingClientRect();
  const spaceBelow = window.innerHeight - inputBounds.bottom;
  const spaceAbove = inputBounds.top;
  list.classList.toggle("opens-up", expanded && spaceBelow < 230 && spaceAbove > spaceBelow);
  list.hidden = !expanded;
  input.setAttribute("aria-expanded", String(expanded));
}

function updateMichelleSuggestions() {
  const query = michelleFilter.value.trim().toLocaleLowerCase();
  const suggestions = michelleSuggestions
    .filter(({ name }) => !query || name.toLocaleLowerCase().includes(query))
    .slice(0, query ? 50 : 10)
    .map(({ name }) => name);
  renderAutocompleteOptions(michelleFilter, michelleOptions, suggestions);
}

function updateMovieSuggestions(filteredMovies) {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const titles = new Map();
  filteredMovies.forEach(movie => {
    const title = (movie.values["Movie Title"] || "").trim();
    const normalizedTitle = title.toLocaleLowerCase();
    if (title && !titles.has(normalizedTitle)) titles.set(normalizedTitle, title);
  });

  renderAutocompleteOptions(searchInput, movieOptions, [...titles.values()].slice(0, query ? 50 : 10));
}

function setupAutocomplete(input, list, refreshSuggestions) {
  let activeOptionIndex = -1;
  const getOptions = () => [...list.querySelectorAll('[role="option"]')];

  function closeSuggestions() {
    activeOptionIndex = -1;
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }

  function setActiveOption(index) {
    const options = getOptions();
    activeOptionIndex = index;
    options.forEach((option, optionIndex) => {
      option.setAttribute("aria-selected", String(optionIndex === activeOptionIndex));
    });
    const activeOption = options[activeOptionIndex];
    if (activeOption) {
      input.setAttribute("aria-activedescendant", activeOption.id);
      activeOption.scrollIntoView({ block: "nearest" });
    } else {
      input.removeAttribute("aria-activedescendant");
    }
  }

  function selectOption(option) {
    input.value = option.dataset.value || "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    closeSuggestions();
  }

  input.addEventListener("focus", () => {
    activeOptionIndex = -1;
    refreshSuggestions();
  });
  input.addEventListener("blur", closeSuggestions);
  input.addEventListener("input", () => {
    activeOptionIndex = -1;
    input.removeAttribute("aria-activedescendant");
  });
  input.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeSuggestions();
      return;
    }
    if (event.key === "Enter" && !list.hidden && activeOptionIndex >= 0) {
      event.preventDefault();
      const activeOption = getOptions()[activeOptionIndex];
      if (activeOption) selectOption(activeOption);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

    refreshSuggestions();
    const options = getOptions();
    if (options.length === 0) return;

    event.preventDefault();
    const direction = event.key === "ArrowDown" ? 1 : -1;
    const nextIndex = activeOptionIndex < 0
      ? (direction === 1 ? 0 : options.length - 1)
      : (activeOptionIndex + direction + options.length) % options.length;
    setActiveOption(nextIndex);
  });
  list.addEventListener("mousedown", event => event.preventDefault());
  list.addEventListener("click", event => {
    if (!(event.target instanceof Element)) return;
    const option = event.target.closest('[role="option"]');
    if (!option || !list.contains(option)) return;
    selectOption(option);
  });
}

function renderTableHeader() {
  const fragment = document.createDocumentFragment();
  const sort = sortOptions[sortBySelect.value];
  getVisibleColumns().forEach(column => {
    const header = document.createElement("th");
    header.scope = "col";
    header.textContent = columnLabels[column] || column;
    if (column === sort.column) {
      header.setAttribute("aria-sort", sort.direction === 1 ? "ascending" : "descending");
      const indicator = document.createElement("span");
      indicator.className = "sort-indicator";
      indicator.setAttribute("aria-hidden", "true");
      indicator.textContent = sort.direction === 1 ? " ↑" : " ↓";
      header.append(indicator);
    }
    fragment.append(header);
  });
  tableHeader.replaceChildren(fragment);
}

function resetMovieTableColumnWidths() {
  movieTable.style.tableLayout = "auto";
  movieTable.querySelector("colgroup")?.remove();
}

function lockMovieTableColumnWidths() {
  if (movieTable.querySelector("colgroup")) return;

  const firstMovieRow = tableBody.querySelector(".movie-row");
  if (!firstMovieRow) return;

  const tableWidth = movieTable.getBoundingClientRect().width;
  const columnWidths = [...firstMovieRow.cells].map(cell => cell.getBoundingClientRect().width);
  const columnGroup = document.createElement("colgroup");
  columnWidths.forEach(width => {
    const column = document.createElement("col");
    column.style.width = `${width / tableWidth * 100}%`;
    columnGroup.append(column);
  });
  movieTable.insertBefore(columnGroup, movieTable.firstChild);
  movieTable.style.tableLayout = "fixed";
}

function getMovieSortValue(movie, column) {
  const value = (movie.values[column] || "").trim();
  if (!value) return null;

  if (column === "Movie Release Date" || column === "Watched Date") {
    const timestamp = Date.parse(value);
    return Number.isFinite(timestamp) ? timestamp : null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function getCalendarDate(value) {
  const normalized = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return normalized;

  const date = new Date(normalized);
  if (!Number.isFinite(date.getTime())) return null;
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function getFilteredMovies() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const filter = statusSelect.value;
  const selectedGenre = genreFilter.value;
  const selectedMichelle = michelleFilter.value.trim().toLocaleLowerCase();
  const selectedLanguage = languageFilter.value;
  const maximumOrder = getOptionalNumber(orderLimitInput);
  const minimumReviews = getOptionalNumber(minimumReviewsInput);
  const watchedDateFrom = watchedDateFromInput.value;
  const watchedDateTo = watchedDateToInput.value;
  const filteredMovies = movies.filter(movie => {
    if (filter === "watched" && !movie.watched) return false;
    if (filter === "unwatched" && movie.watched) return false;
    if (watchedDateFrom || watchedDateTo) {
      const watchedDate = getCalendarDate(movie.values["Watched Date"] || "");
      if (watchedDate === null) return false;
      if (watchedDateFrom && watchedDate < watchedDateFrom) return false;
      if (watchedDateTo && watchedDate > watchedDateTo) return false;
    }
    if (selectedGenre && !(movie.values.Genres || "").split("|").some(genre => genre.trim().toLocaleLowerCase() === selectedGenre)) return false;
    if (selectedMichelle && !(movie.values["Michelle Name"] || "").toLocaleLowerCase().includes(selectedMichelle)) return false;
    if (selectedLanguage && (movie.values["Original Language"] || "").trim().toLocaleLowerCase() !== selectedLanguage) return false;
    const orderText = movie.values.Order || "";
    const order = Number(orderText);
    if (maximumOrder !== null && (orderText.trim() === "" || !Number.isFinite(order) || order > maximumOrder)) return false;
    const reviewCount = Number(movie.values["Movie Vote Count"]) || 0;
    if (minimumReviews !== null && reviewCount < minimumReviews) return false;
    return !query || (movie.values["Movie Title"] || "").toLocaleLowerCase().includes(query);
  });

  const watchedCount = filteredMovies.reduce((count, movie) => count + Number(movie.watched), 0);
  summary.textContent = `${filteredMovies.length.toLocaleString()} matching movies · ${watchedCount.toLocaleString()} watched · ${(filteredMovies.length - watchedCount).toLocaleString()} to go`;

  const sort = sortOptions[sortBySelect.value];
  return filteredMovies.sort((first, second) => {
    const firstValue = getMovieSortValue(first, sort.column);
    const secondValue = getMovieSortValue(second, sort.column);
    if (firstValue === null && secondValue !== null) return 1;
    if (secondValue === null && firstValue !== null) return -1;
    if (firstValue !== null && secondValue !== null) {
      const difference = (firstValue - secondValue) * sort.direction;
      if (difference !== 0) return difference;
    }
    if (sort.column === "Watched Date" && firstValue === secondValue) {
      const firstVoteCount = getMovieSortValue(first, "Movie Vote Count");
      const secondVoteCount = getMovieSortValue(second, "Movie Vote Count");
      if (firstVoteCount === null && secondVoteCount !== null) return 1;
      if (secondVoteCount === null && firstVoteCount !== null) return -1;
      if (firstVoteCount !== null && secondVoteCount !== null) {
        const voteDifference = secondVoteCount - firstVoteCount;
        if (voteDifference !== 0) return voteDifference;
      }
    }
    return first.values["Movie Title"].localeCompare(second.values["Movie Title"], undefined, { sensitivity: "base" });
  });
}

function renderMovies() {
  resetMovieTableColumnWidths();
  const filteredMovies = getFilteredMovies();
  updateMovieSuggestions(filteredMovies);
  const pageCount = Math.max(1, Math.ceil(filteredMovies.length / pageSize));
  currentPage = Math.min(currentPage, pageCount);
  pageJumpInput.max = String(pageCount);
  pageJumpInput.value = String(currentPage);

  renderTableHeader();
  const startIndex = (currentPage - 1) * pageSize;
  const pageMovies = filteredMovies.slice(startIndex, startIndex + pageSize);
  const fragment = document.createDocumentFragment();

  if (pageMovies.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.className = "movie-table-empty";
    cell.colSpan = Math.max(1, getVisibleColumns().length);
    cell.textContent = "No movies match. Try another search or filter.";
    row.append(cell);
    fragment.append(row);
  } else {
    pageMovies.forEach((movie, index) => {
      const row = document.createElement("tr");
      row.className = "movie-row";
      const descriptionId = `movie-description-${startIndex + index}`;
      const visibleColumns = getVisibleColumns();
      visibleColumns.forEach(column => row.append(makeMovieCell(movie, column, descriptionId)));

      const descriptionRow = document.createElement("tr");
      descriptionRow.id = descriptionId;
      descriptionRow.className = "movie-description-row";
      descriptionRow.hidden = true;
      const titleColumnIndex = Math.max(0, visibleColumns.indexOf("Movie Title"));
      if (titleColumnIndex > 0) {
        const spacer = document.createElement("td");
        spacer.className = "movie-description-spacer";
        spacer.colSpan = titleColumnIndex;
        descriptionRow.append(spacer);
      }
      const descriptionCell = document.createElement("td");
      descriptionCell.className = "movie-description-cell";
      descriptionCell.colSpan = visibleColumns.length - titleColumnIndex;
      const overview = document.createElement("p");
      overview.textContent = movie.values.Overview || "No description available.";
      descriptionCell.append(overview);
      const reviewText = (movie.values["My Review"] || "").trim();
      if (reviewText) {
        const review = document.createElement("div");
        review.className = "movie-review-detail";
        const spoilerWall = document.createElement("details");
        spoilerWall.className = "movie-spoiler-wall";
        const spoilerSummary = document.createElement("summary");
        spoilerSummary.textContent = "Spoiler alert - click to reveal my review";
        const reviewParagraph = document.createElement("p");
        reviewParagraph.textContent = reviewText;
        spoilerWall.append(spoilerSummary, reviewParagraph);
        review.append(spoilerWall);
        descriptionCell.append(review);
      }
      descriptionRow.append(descriptionCell);

      fragment.append(row, descriptionRow);
    });
  }

  tableBody.replaceChildren(fragment);
  const firstResult = filteredMovies.length ? startIndex + 1 : 0;
  const lastResult = Math.min(startIndex + pageSize, filteredMovies.length);
  pageStatus.textContent = `Showing ${firstResult.toLocaleString()}–${lastResult.toLocaleString()} of ${filteredMovies.length.toLocaleString()} · page ${currentPage} of ${pageCount}`;
  previousButton.disabled = currentPage <= 1;
  nextButton.disabled = currentPage >= pageCount;
}

const michelleChartColors = ["#fa5962", "#e8a87c", "#78cfd0", "#c6a9df", "#efc95e", "#91c788", "#8096d8", "#d78bad", "#a5a58a", "#d49a72", "#7f9e9d", "#c9b1d3", "#e6c07b", "#8ebf8f", "#a5a5d4", "#d48ca0", "#b2b28f", "#d4a77e", "#7fa6a5", "#cbb1d0"];

function renderWatchedMichelleChart() {
  const watchedByMichelle = new Map();
  movies.filter(movie => movie.watched).forEach(movie => {
    const name = (movie.values["Michelle Name"] || "").trim();
    if (!name) return;
    const normalizedName = name.toLocaleLowerCase();
    const identity = (movie.values["Movie ID"] || "").trim()
      || (movie.values["Movie Title"] || "").trim().toLocaleLowerCase();
    if (!identity) return;
    if (!watchedByMichelle.has(normalizedName)) watchedByMichelle.set(normalizedName, { name, movies: new Map() });
    const parsedRating = Number((movie.values["My Rating"] || "").trim());
    watchedByMichelle.get(normalizedName).movies.set(identity, {
      title: (movie.values["Movie Title"] || "").trim() || identity,
      rating: Number.isFinite(parsedRating) && parsedRating > 0 ? parsedRating : null,
      michelle: name
    });
  });

  const summarizeEntry = entry => {
    const records = [...entry.movies.values()];
    const rated = records.filter(record => record.rating !== null);
    const average = rated.length ? rated.reduce((sum, record) => sum + record.rating, 0) / rated.length : null;
    const highest = rated.reduce((best, record) => !best || record.rating > best.rating ? record : best, null);
    const lowest = rated.reduce((best, record) => !best || record.rating < best.rating ? record : best, null);
    return { name: entry.name, records, count: records.length, average, highest, lowest };
  };
  const rawCounts = [...watchedByMichelle.values()].map(summarizeEntry).filter(entry => entry.count > 0);
  const singles = rawCounts.filter(entry => entry.count === 1);
  const counts = rawCounts.filter(entry => entry.count > 1)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  if (singles.length) {
    const records = singles.flatMap(entry => entry.records);
    const rated = records.filter(record => record.rating !== null);
    counts.push({
      name: "Other",
      records,
      count: records.length,
      average: rated.length ? rated.reduce((sum, record) => sum + record.rating, 0) / rated.length : null,
      highest: rated.reduce((best, record) => !best || record.rating > best.rating ? record : best, null),
      lowest: rated.reduce((best, record) => !best || record.rating < best.rating ? record : best, null),
      includes: singles.map(entry => entry.name).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }))
    });
  }
  if (michelleChartMode === "rating") {
    counts.sort((a, b) => (b.average ?? -1) - (a.average ?? -1)
      || a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  }
  const chartWeight = entry => michelleChartMode === "rating" ? (entry.average ?? 0) : entry.count;
  const total = counts.reduce((sum, entry) => sum + chartWeight(entry), 0);

  michellePieChart.replaceChildren();
  michelleChartLegend.replaceChildren();
  if (!total) {
    michelleChartStatus.textContent = michelleChartMode === "rating"
      ? "No average ratings are available for the watched movies."
      : "No watched movies have a Michelle name recorded yet.";
    return;
  }

  let selectedChartEntry = null;
  const showDetails = entry => {
    if (selectedChartEntry === entry.name) {
      selectedChartEntry = null;
      michelleChartDetails.replaceChildren();
      const prompt = document.createElement("p");
      prompt.textContent = "Select a slice or legend name to see details.";
      michelleChartDetails.append(prompt);
      return;
    }
    selectedChartEntry = entry.name;
    michelleChartDetails.replaceChildren();
    const heading = document.createElement("strong");
    heading.textContent = entry.name;
    const list = document.createElement("dl");
    const ratedDescription = record => {
      const michelle = entry.name === "Other" && record.michelle ? ` (${record.michelle})` : "";
      return `${record.rating} - ${record.title}${michelle}`;
    };
    const rows = [
      ["Total movies", String(entry.count)],
      ["Average rating", entry.average === null ? "Not available" : entry.average.toFixed(1)],
      ["Highest rating", entry.highest ? ratedDescription(entry.highest) : "Not available"],
      ["Lowest rating", entry.lowest ? ratedDescription(entry.lowest) : "Not available"]
    ];
    rows.forEach(([term, description]) => {
      const row = document.createElement("div");
      const dt = document.createElement("dt");
      dt.textContent = term;
      const dd = document.createElement("dd");
      dd.textContent = description;
      row.append(dt, dd);
      list.append(row);
    });
    michelleChartDetails.append(heading, list);

    if (entry.name === "Other") {
      const includedHeading = document.createElement("h4");
      includedHeading.textContent = "Michelles included";
      const includedList = document.createElement("ul");
      includedList.className = "michelle-chart-detail-list";
      entry.includes.forEach(name => {
        const item = document.createElement("li");
        item.textContent = name;
        includedList.append(item);
      });
      michelleChartDetails.append(includedHeading, includedList);
    }

    const moviesHeading = document.createElement("h4");
    moviesHeading.textContent = "Movies";
    const moviesList = document.createElement("ul");
    moviesList.className = "michelle-chart-detail-list michelle-chart-movie-list";
    [...entry.records].sort((a, b) => {
      if (a.rating === null && b.rating !== null) return 1;
      if (a.rating !== null && b.rating === null) return -1;
      if (a.rating !== null && b.rating !== null && a.rating !== b.rating) return b.rating - a.rating;
      return (a.title || "").localeCompare(b.title || "", undefined, { sensitivity: "base" });
    }).forEach(record => {
      const item = document.createElement("li");
      item.textContent = record.title || "Untitled movie";
      if (entry.name === "Other" && record.michelle) item.textContent += ` — ${record.michelle}`;
      item.textContent += record.rating === null ? " - Rating unavailable" : ` - Rated ${record.rating}`;
      moviesList.append(item);
    });
    michelleChartDetails.append(moviesHeading, moviesList);
  };

  let cumulative = 0;
  counts.forEach((entry, index) => {
    const portion = chartWeight(entry) / total;
    const startAngle = cumulative * Math.PI * 2 - Math.PI / 2;
    const endAngle = (cumulative + portion) * Math.PI * 2 - Math.PI / 2;
    const start = { x: 80 + 60 * Math.cos(startAngle), y: 80 + 60 * Math.sin(startAngle) };
    const end = { x: 80 + 60 * Math.cos(endAngle), y: 80 + 60 * Math.sin(endAngle) };
    const largeArc = portion > 0.5 ? 1 : 0;
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.dataset.chartSegment = "true";
    path.setAttribute("d", `M 80 80 L ${start.x} ${start.y} A 60 60 0 ${largeArc} 1 ${end.x} ${end.y} Z`);
    path.setAttribute("fill", michelleChartColors[index % michelleChartColors.length]);
    path.setAttribute("aria-hidden", "true");
    const showTooltip = event => {
      michelleChartTooltip.replaceChildren();
      if (entry.name === "Other") {
        michelleChartTooltip.append(document.createTextNode("Other includes:"));
        entry.includes.forEach(name => {
          michelleChartTooltip.append(document.createElement("br"), document.createTextNode(name));
        });
        if (michelleChartMode === "count") {
          michelleChartTooltip.append(document.createElement("br"), document.createTextNode(`${entry.count} watched movie${entry.count === 1 ? "" : "s"}`));
        } else {
          michelleChartTooltip.append(document.createElement("br"), document.createTextNode(`Average rating: ${entry.average === null ? "N/A" : entry.average.toFixed(1)}`));
        }
      } else if (michelleChartMode === "rating") {
        michelleChartTooltip.textContent = `${entry.name} · Average rating: ${entry.average === null ? "N/A" : entry.average.toFixed(1)}`;
      } else {
        michelleChartTooltip.textContent = `${entry.name} · ${entry.count} watched movie${entry.count === 1 ? "" : "s"}`;
      }
      michelleChartTooltip.hidden = false;
      if (event?.clientX) {
        const bounds = michellePieChart.getBoundingClientRect();
        michelleChartTooltip.style.left = `${event.clientX - bounds.left}px`;
        michelleChartTooltip.style.top = `${event.clientY - bounds.top}px`;
      } else {
        michelleChartTooltip.style.left = "50%";
        michelleChartTooltip.style.top = "12px";
      }
    };
    path.addEventListener("mouseenter", showTooltip);
    path.addEventListener("mousemove", showTooltip);
    path.addEventListener("mouseleave", () => { michelleChartTooltip.hidden = true; });
    path.addEventListener("click", () => showDetails(entry));
    michellePieChart.append(path);

    if (portion >= 0.12) {
      const labelAngle = startAngle + portion * Math.PI;
      const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
      label.setAttribute("x", String(80 + 36 * Math.cos(labelAngle)));
      label.setAttribute("y", String(80 + 36 * Math.sin(labelAngle)));
      label.setAttribute("text-anchor", "middle");
      label.setAttribute("dominant-baseline", "middle");
      label.setAttribute("class", "michelle-pie-label");
      label.textContent = entry.name;
      michellePieChart.append(label);

      const availableWidth = Math.max(20, Math.min(58, portion * 180));
      let fontSize = Math.min(8, availableWidth / (Math.max(entry.name.length, 1) * 0.58));
      fontSize = Math.max(3.5, fontSize);
      label.style.fontSize = `${fontSize}px`;
      const naturalWidth = label.getComputedTextLength?.() || entry.name.length * fontSize * 0.58;
      if (naturalWidth > availableWidth) {
        label.setAttribute("textLength", String(availableWidth));
        label.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }
    }

    const legendItem = document.createElement("button");
    legendItem.type = "button";
    legendItem.className = "michelle-chart-legend-item";
    const swatch = document.createElement("span");
    swatch.className = "michelle-chart-swatch";
    swatch.style.background = michelleChartColors[index % michelleChartColors.length];
    const legendLabel = document.createElement("span");
    legendLabel.textContent = michelleChartMode === "rating"
      ? `${entry.name} · ${entry.average === null ? "N/A" : entry.average.toFixed(1)}`
      : `${entry.name} · ${entry.count}`;
    legendItem.append(swatch, legendLabel);
    legendItem.addEventListener("click", () => showDetails(entry));
    michelleChartLegend.append(legendItem);
    cumulative += portion;
  });
  michelleChartStatus.textContent = michelleChartMode === "rating"
    ? "Slice size represents average rating. Names with 1 movie are grouped under Other."
    : `${total.toLocaleString()} watched movie${total === 1 ? "" : "s"}. Names with 1 movie are grouped under Other.`;
}

michelleChartModeButtons.forEach(button => {
  button.addEventListener("click", () => {
    michelleChartMode = button.dataset.chartMode;
    michelleChartModeButtons.forEach(option => option.setAttribute("aria-pressed", String(option === button)));
    renderWatchedMichelleChart();
  });
});

function showLoadError(error) {
  console.error("Could not load the Michelle movie list from Google Sheets.", error);
  totalSummary.setAttribute("role", "alert");
  totalSummary.textContent = "The live movie list could not be loaded. Try again later or open the original spreadsheet.";
  summary.textContent = "Filtered movie counts are unavailable.";
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.className = "movie-table-empty";
  cell.colSpan = Math.max(1, getVisibleColumns().length);
  cell.textContent = "The spreadsheet data is unavailable right now.";
  row.append(cell);
  tableBody.replaceChildren(row);
  pageStatus.textContent = "List unavailable";
}

async function loadMovies() {
  const response = await fetch(csvUrl, { cache: "no-store" });
  if (!response.ok) throw new Error(`Google Sheets returned HTTP ${response.status}.`);

  const csvText = (await response.text()).replace(/^\uFEFF/, "");
  const rows = parseCsv(csvText);
  const headers = rows.shift();
  if (!headers) throw new Error("The published spreadsheet is empty.");

  sourceColumns = headers.map(header => header.trim());
  const requiredColumns = [
    "Watched Date",
    "My Rating",
    "My Review",
    "Movie Title",
    "Michelle Name",
    "Michelle Popularity",
    "Genres",
    "Original Language",
    "Order",
    "Movie Vote Count",
    "Movie Release Date",
    "Overview"
  ];
  const missingColumn = requiredColumns.find(name => !sourceColumns.includes(name));
  if (missingColumn) throw new Error(`The published spreadsheet is missing the "${missingColumn}" column.`);

  movies = rows.map(row => {
    const values = Object.fromEntries(sourceColumns.map((column, index) => [column, row[index] || ""]));
    return {
      values,
      watched: (values["Watched Date"] || "").trim() !== ""
    };
  }).filter(movie => movie.values["Movie Title"].trim() !== "");

  if (movies.length === 0) throw new Error("The published spreadsheet contains no movie rows.");

  visibleColumns = new Set([...defaultColumns].filter(column => sourceColumns.includes(column)));
  renderColumnOptions();
  renderFilterOptions();

  const watchedCount = movies.reduce((count, movie) => count + Number(movie.watched), 0);
  totalSummary.textContent = `${movies.length.toLocaleString()} movies · ${watchedCount.toLocaleString()} watched · ${(movies.length - watchedCount).toLocaleString()} to go`;
  renderWatchedMichelleChart();
  renderMovies();
}

searchInput.addEventListener("input", () => {
  currentPage = 1;
  renderMovies();
});
statusSelect.addEventListener("change", () => {
  currentPage = 1;
  renderMovies();
});
sortBySelect.addEventListener("change", () => {
  currentPage = 1;
  renderMovies();
});
for (const filter of [genreFilter, languageFilter]) {
  filter.addEventListener("change", () => {
    currentPage = 1;
    renderMovies();
  });
}
function validateWatchedDateFilters() {
  let fromIsInvalid = watchedDateFromInput.validity.badInput;
  let toIsInvalid = watchedDateToInput.validity.badInput;

  if (!fromIsInvalid && !toIsInvalid && watchedDateFromInput.value && watchedDateToInput.value
      && watchedDateFromInput.value > watchedDateToInput.value) {
    fromIsInvalid = true;
    toIsInvalid = true;
  }

  watchedDateFromInput.setAttribute("aria-invalid", String(fromIsInvalid));
  watchedDateToInput.setAttribute("aria-invalid", String(toIsInvalid));
  return !fromIsInvalid && !toIsInvalid;
}

for (const input of [watchedDateFromInput, watchedDateToInput]) {
  input.addEventListener("input", validateWatchedDateFilters);
  input.addEventListener("change", () => {
    if (!validateWatchedDateFilters()) return;
    currentPage = 1;
    renderMovies();
  });
}
function clearWatchedDateFilter(input) {
  input.value = "";
  validateWatchedDateFilters();
  currentPage = 1;
  renderMovies();
}

clearWatchedDateFromButton.addEventListener("click", () => clearWatchedDateFilter(watchedDateFromInput));
clearWatchedDateToButton.addEventListener("click", () => clearWatchedDateFilter(watchedDateToInput));
michelleFilter.addEventListener("input", () => {
  updateMichelleSuggestions();
  currentPage = 1;
  renderMovies();
});
orderLimitInput.addEventListener("input", () => {
  currentPage = 1;
  renderMovies();
});
minimumReviewsInput.addEventListener("input", () => {
  currentPage = 1;
  renderMovies();
});
previousButton.addEventListener("click", () => {
  currentPage -= 1;
  renderMovies();
});
nextButton.addEventListener("click", () => {
  currentPage += 1;
  renderMovies();
});
pageJumpForm.addEventListener("submit", event => {
  event.preventDefault();
  currentPage = Number(pageJumpInput.value);
  renderMovies();
});
resetColumnsButton.addEventListener("click", () => {
  visibleColumns = new Set([...defaultColumns].filter(column => sourceColumns.includes(column)));
  columnOptions.querySelectorAll('input[type="checkbox"]').forEach(checkbox => {
    checkbox.checked = visibleColumns.has(checkbox.dataset.column);
  });
  renderMovies();
});
setupAutocomplete(searchInput, movieOptions, () => updateMovieSuggestions(getFilteredMovies()));
setupAutocomplete(michelleFilter, michelleOptions, updateMichelleSuggestions);
tableBody.addEventListener("click", event => {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const row = target.closest("tr.movie-row");
  if (!row) return;
  const descriptionRow = row.nextElementSibling;
  if (!descriptionRow?.classList.contains("movie-description-row")) return;

  if (descriptionRow.hidden) lockMovieTableColumnWidths();
  descriptionRow.hidden = !descriptionRow.hidden;
  row.querySelector(".movie-title")?.setAttribute("aria-expanded", String(!descriptionRow.hidden));
});

loadMovies().catch(showLoadError);
