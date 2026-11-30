(() => {
  // Builds complete corrected versions of the checked text. Each variant is a
  // list of non-overlapping edits that can be previewed and applied at once.
  const MAX_VARIANTS = 3;

  function choose(issues, pick) {
    const edits = [];
    let end = -1;
    let lastInsertion = -1;
    for (const issue of issues.toSorted((a, b) => a.start - b.start || a.end - b.end)) {
      const replacement = pick(issue);
      if (replacement === undefined || replacement === issue.original) continue;
      const insertion = issue.start === issue.end;
      if (issue.start < end || (insertion && issue.start === lastInsertion)) continue;
      edits.push({ start: issue.start, end: issue.end, original: issue.original, replacement, issue });
      end = Math.max(end, issue.end);
      if (insertion) lastInsertion = issue.start;
    }
    return edits;
  }

  function applyEdits(text, edits) {
    let result = "";
    let cursor = 0;
    for (const edit of edits) {
      result += text.slice(cursor, edit.start) + edit.replacement;
      cursor = edit.end;
    }
    return result + text.slice(cursor);
  }

  // A short before/after excerpt for each change, cut at word boundaries.
  function preview(text, edit, context = 18) {
    const from = Math.max(0, edit.start - context);
    const to = Math.min(text.length, edit.end + context);
    const before = text.slice(from, edit.start).replace(/^\S*\s/u, from > 0 ? "" : "$&");
    const after = text.slice(edit.end, to).replace(/\s\S*$/u, to < text.length ? "" : "$&");
    const line = value => value.replace(/[ \t]*\n\s*/gu, " ↵ ");
    return { before: line((from > 0 && before !== text.slice(from, edit.start) ? "…" : "") + before),
      removed: edit.original, added: edit.replacement, after: line(after + (to < text.length ? "…" : "")) };
  }

  function build(text, issues, { styleHints = true } = {}) {
    const fixable = issues.filter(issue => issue.suggestions?.length
      && text.slice(issue.start, issue.end) === issue.original);
    const core = fixable.filter(issue => issue.kind !== "style");
    const candidates = [
      { id: "recommended", label: "Empfohlen", description: "Rechtschreibung, Grammatik und Zeichensetzung",
        edits: choose(core, issue => issue.suggestions[0]) },
      { id: "style", label: "Mit Stilhinweisen", description: "Zusätzlich Ausdruck und Typografie",
        edits: styleHints ? choose(fixable, issue => issue.suggestions[0]) : [] },
      { id: "alternative", label: "Alternative Vorschläge", description: "Andere Wortwahl an mehrdeutigen Stellen",
        edits: choose(core, issue => (!issue.preferred && issue.suggestions[1]) || issue.suggestions[0]) }
    ];
    const seen = new Set();
    const variants = [];
    for (const candidate of candidates) {
      if (!candidate.edits.length) continue;
      const corrected = applyEdits(text, candidate.edits);
      if (seen.has(corrected)) continue;
      seen.add(corrected);
      const alternatives = candidate.edits.filter(edit => edit.replacement !== edit.issue.suggestions[0]).length;
      variants.push({ ...candidate, text: corrected,
        description: candidate.id === "alternative" ? `${candidate.description} (${alternatives})` : candidate.description,
        changes: candidate.edits.map(edit => preview(text, edit)) });
      if (variants.length === MAX_VARIANTS) break;
    }
    return variants;
  }

  globalThis.LGPVariants = { build, applyEdits };
})();
