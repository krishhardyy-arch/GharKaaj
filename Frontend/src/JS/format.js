// small helpers for showing dates on the pages

// "2026-12-09" -> "Wed, 9 Dec 2026" (the date is read as a local date, so it never moves one day)
export const niceDate = (dateText) => {
    let [y, m, d] = String(dateText).slice(0, 10).split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
};
