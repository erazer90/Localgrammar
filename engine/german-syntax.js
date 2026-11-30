import { nounReadings } from "./german-compounds.js";

// Topological subject-verb agreement for German main clauses. The rule
// chunks a clause into noun phrases, prepositional phrases and the finite
// verb. It reports a mismatch only when no nominative noun phrase in the
// prefield or middle field agrees with the verb and all candidates share one
// grammatical number. Pronoun subjects, coordination, imperatives and
// unknown words stay with the narrower rules or are skipped.
const wordPattern = /[\p{L}\p{M}]+(?:[-‑][\p{L}\p{M}]+)*|\d+(?:[.,]\d+)?/gu;
const determinerTag = /^(ART:(?:DEF|IND)|PRO:(?:POS|DEM|IND)):(NOM|DAT|AKK|GEN):(SIN|PLU):(MAS|FEM|NEU)(?::(BEG|B\/S))?$/u;
const modifierTag = /^(?:ADJ|PA1|PA2):(NOM|DAT|AKK|GEN):(SIN|PLU):(MAS|FEM|NEU):[^:]+:(DEF|IND|SOL)/u;
const verbTag = /^(VER(?::(?:AUX|MOD))?):([123]):(SIN|PLU):(PRÄ|PRT|KJ1|KJ2)((?::[^:]+)*)$/u;
const subjectPronoun = /^(?:ich|du|er|sie|es|wir|ihr|man)$/iu;
const coordinator = /^(?:und|oder|sowie|bzw|beziehungsweise|sowohl|weder|entweder|als|wie|plus|samt)$/iu;
const quantity = /^(?:Reihe|Menge|Anzahl|Vielzahl|Teil|Großteil|Hälfte|Drittel|Viertel|Mehrheit|Mehrzahl|Minderheit|Gruppe|Paar|Dutzend|Prozent|Handvoll|Rest|Summe)$/u;
const temporal = /^(?:Ende|Anfang|Mitte|Beginn|Morgen|Abend|Mittag|Vormittag|Nachmittag|Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag|Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|Woche|Monat|Jahr|Quartal)$/u;
const numerals = /^(?:zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf|zwanzig|dreißig|vierzig|fünfzig|hundert|tausend|beide|beiden|beider)$/iu;
const cases = ["NOM", "AKK", "DAT", "GEN"];

const capitalize = word => word[0].toUpperCase() + word.slice(1);
const isCapitalized = word => /^\p{Lu}/u.test(word);

function tokenInfo(lexicon, match, clauseStart) {
  const word = match[0];
  const lower = word.toLowerCase();
  const own = lexicon.analyses(word);
  const lowered = word === lower ? own : lexicon.analyses(lower);
  const initial = match.index === clauseStart;
  const usable = isCapitalized(word) && !initial ? own : [...own, ...lowered];
  const info = { word, lower, start: match.index, end: match.index + word.length, known: usable.length > 0,
    determiners: [], modifiers: [], nouns: [], verbs: [], numeral: numerals.test(word) || /^\d/u.test(word) };
  for (const { tag, word: lemma } of usable) {
    const det = determinerTag.exec(tag);
    if (det && (det[1].startsWith("ART") || det[5])) {
      info.determiners.push({ grammaticalCase: det[2], number: det[3], gender: det[4],
        declension: det[1] === "ART:DEF" || det[1] === "PRO:DEM" ? "DEF" : "IND" });
    }
    const modifier = modifierTag.exec(tag);
    if (modifier) info.modifiers.push({ grammaticalCase: modifier[1], number: modifier[2], gender: modifier[3], declension: modifier[4] });
    const verb = verbTag.exec(tag);
    if (verb && !lemma.includes(" ")) {
      info.verbs.push({ lemma, type: verb[1], person: verb[2], number: verb[3], mood: verb[4], detail: verb[5] });
    }
    if (tag.startsWith("PRP:")) info.preposition = true;
    if (tag.startsWith("VER:IMP")) info.imperative = true;
    if (/^(?:ADV|NEG|PTK)/u.test(tag)) info.adverb = true;
    if (tag.startsWith("PRO:PER") || tag.startsWith("PRO:REF")) info.pronoun = true;
  }
  if (isCapitalized(word) && (!initial || !lowered.length || own.some(({ tag }) => tag.startsWith("SUB:")))) {
    info.nouns = nounReadings(lexicon, word).map(noun => ({ ...noun }));
    // Strong plural forms of nominalized participles (“zwölf Mitarbeitende”)
    // are missing from the morphology data.
    if (info.nouns.some(noun => noun.inflection === ":ADJ") && /e$|en$/u.test(word)) {
      const gender = info.nouns.find(noun => noun.inflection === ":ADJ").gender;
      for (const grammaticalCase of word.endsWith("en") ? cases : ["NOM", "AKK"]) {
        info.nouns.push({ grammaticalCase, number: "PLU", gender, synthetic: true });
      }
    }
  }
  return info;
}

const genderMatches = (left, right) => left === right || left === "NOG" || right === "NOG";

// Parse “(det) (modifier|numeral)* noun” and return the consistent readings.
function nounPhrase(tokens, index) {
  let cursor = index;
  const determiner = tokens[cursor]?.determiners.length && !tokens[cursor].nouns.length ? tokens[cursor++] : null;
  const modifiers = [];
  while (cursor < tokens.length && modifiers.length < 4 && !tokens[cursor].nouns.length
      && (tokens[cursor].modifiers.length || tokens[cursor].numeral) && !isCapitalized(tokens[cursor].word)) {
    modifiers.push(tokens[cursor++]);
  }
  const head = tokens[cursor];
  if (!head || !isCapitalized(head.word) || (!head.nouns.length && head.known)) return null;
  if (!determiner && !modifiers.length && !head.nouns.length) return null;
  const readings = [];
  for (const noun of head.nouns) {
    const articles = determiner ? determiner.determiners.filter(det => det.grammaticalCase === noun.grammaticalCase
      && det.number === noun.number && genderMatches(det.gender, noun.gender)) : [null];
    if (!articles.length) continue;
    // Without an article, adjectives take the strong ending (“kurze Hinweise”).
    const declensions = new Set(articles.map(det => det?.declension ?? "SOL"));
    if (!modifiers.every(item => (item.numeral ? noun.number === "PLU" || /^\d/u.test(item.word)
      : item.modifiers.some(mod => mod.grammaticalCase === noun.grammaticalCase && mod.number === noun.number
        && genderMatches(mod.gender, noun.gender) && (declensions.has(mod.declension)
          || (mod.declension === "SOL" && declensions.has("IND"))))))) continue;
    readings.push({ grammaticalCase: noun.grammaticalCase, number: noun.number });
  }
  return { start: index, end: cursor, head, readings, bare: !determiner && !modifiers.length,
    unknown: !head.nouns.length };
}

function finiteVerb(tokens, index, initial) {
  const token = tokens[index];
  if (!token.verbs.length || (isCapitalized(token.word) && !initial) || token.determiners.length) return false;
  if (tokens[index - 1]?.lower === "zu") return false;
  // “schicken” can be an attributive adjective in “die schicken Räume”.
  const next = tokens[index + 1];
  return !(token.modifiers.length && next && isCapitalized(next.word) && next.nouns.length);
}

function chunk(tokens) {
  const chunks = [];
  for (let i = 0; i < tokens.length;) {
    const token = tokens[i];
    if (token.preposition && (i === 0 || !isCapitalized(token.word)) && i + 1 < tokens.length) {
      let end = i + 1;
      let phrase = nounPhrase(tokens, end);
      if (!phrase && tokens[end]?.adverb) phrase = nounPhrase(tokens, end + 1);
      end = phrase ? phrase.end : end;
      chunks.push({ type: "PP", start: i, end, phrase });
      i = end + 1;
      continue;
    }
    const phrase = nounPhrase(tokens, i);
    if (phrase) {
      chunks.push({ type: "NP", start: i, end: phrase.end, phrase });
      i = phrase.end + 1;
      continue;
    }
    chunks.push({ type: finiteVerb(tokens, i, i === 0) ? "V" : "W", start: i, end: i, token });
    i++;
  }
  return chunks;
}

const nominative = phrase => new Set(phrase.readings.filter(item => item.grammaticalCase === "NOM").map(item => item.number));
const genitive = phrase => phrase.readings.some(item => item.grammaticalCase === "GEN");

function clauseAgreement(text, clause, offset, boundary, lexicon, add) {
  const matches = [...clause.matchAll(wordPattern)];
  if (matches.length < 3 || /[„“"«»()]/u.test(clause)) return;
  const tokens = matches.map(match => tokenInfo(lexicon, match, 0));
  if (tokens.some(token => subjectPronoun.test(token.word) || coordinator.test(token.word))) return;
  const chunks = chunk(tokens);
  const verbIndex = chunks.findIndex(item => item.type === "V");
  if (verbIndex < 0) return;
  const verb = chunks[verbIndex].token;
  const prefield = chunks.slice(0, verbIndex);
  const nextVerb = chunks.findIndex((item, index) => index > verbIndex && item.type === "V");
  const middle = chunks.slice(verbIndex + 1, nextVerb < 0 ? undefined : nextVerb);
  const question = /\?\s*$/u.test(text.slice(offset + clause.length, offset + clause.length + 2));
  if (!prefield.length && boundary !== "," && !question) return;
  if (verb.imperative && (tokens.some(token => token.lower === "bitte") || /!/u.test(clause))) return;
  // The prefield holds exactly one constituent: a noun phrase or a
  // prepositional phrase with attached phrases, or a single adverb.
  if (prefield.length) {
    const [first, ...attached] = prefield;
    const adverb = first.type === "W" && first.token.adverb && !attached.length;
    if (!adverb && first.type !== "NP" && first.type !== "PP") return;
    if (attached.some(item => item.type === "W" || (item.type === "NP" && !genitive(item.phrase)))) return;
    if (prefield.some(item => item.phrase?.unknown)) return;
  }
  if (middle.some(item => item.type === "W" && (item.token.pronoun && !/^(?:sich|mich|dich|uns|euch|ihm|ihnen|ihn)$/iu.test(item.token.word))
      // Names and titles (“Herr Schulz”) can be the subject.
      || (item.type === "W" && isCapitalized(item.token.word))
      || (item.type === "NP" && item.phrase.bare && /^(?:Herr|Frau|Dr|Prof)$/u.test(item.phrase.head.word))
      || item.phrase?.unknown)) return;

  const candidates = [];
  if (prefield[0]?.type === "NP") candidates.push(prefield[0].phrase);
  for (const item of middle) {
    if (item.type !== "NP") continue;
    if (item.phrase.bare && (temporal.test(item.phrase.head.word) || /^(?:Herr|Frau)$/u.test(item.phrase.head.word))) continue;
    candidates.push(item.phrase);
  }
  const subjects = candidates.filter(phrase => nominative(phrase).size);
  if (!subjects.length || subjects.some(phrase => quantity.test(phrase.head.word))) return;
  const thirdPerson = verb.verbs.filter(form => form.person === "3");
  if (subjects.some(phrase => [...nominative(phrase)].some(number => thirdPerson.some(form => form.number === number)))) return;
  if (verb.verbs.some(form => form.person !== "3") && !thirdPerson.length && verb.verbs.every(form => form.person === "1")) return;
  const numbers = new Set(subjects.flatMap(phrase => [...nominative(phrase)]));
  if (numbers.size !== 1) return;
  const [number] = numbers;
  const finite = verb.verbs;
  const primary = finite.filter(form => form.mood === "PRÄ" || form.mood === "PRT");
  const forms = [...new Set((primary.length ? primary : finite).flatMap(form =>
    lexicon.inflections(form.lemma, `${form.type}:3:${number}:${form.mood}${form.detail}`)
      .map(word => isCapitalized(verb.word) ? capitalize(word) : word.toLowerCase())))];
  if (forms.length !== 1) return;
  add("DE_SUBJEKT_VERB", offset + verb.start, offset + verb.end, forms[0],
    "Die Verbform muss zu Person und Zahl des Subjekts passen.");
}

export function germanClauseAgreement(text, lexicon) {
  const issues = [];
  const add = (id, start, end, replacement, message) => {
    const original = text.slice(start, end);
    if (replacement !== original) {
      issues.push({ id, start, end, original, suggestions: [replacement], kind: "grammar", preferred: true, message });
    }
  };
  for (const clause of text.matchAll(/[^.!?;:,\n\r–]+/gu)) {
    const leading = clause[0].match(/^\s*/u)[0].length;
    const body = clause[0].slice(leading).trimEnd();
    if (!body) continue;
    clauseAgreement(text, body, clause.index + leading, text[clause.index - 1], lexicon, add);
  }
  return issues;
}

// Lowercase nouns after an attributive adjective, e.g. “Weitere hinweise:”.
export function germanNounCapitalization(text, lexicon) {
  const issues = [];
  for (const clause of text.matchAll(/[^.!?;:,\n\r]+/gu)) {
    const matches = [...clause[0].matchAll(wordPattern)];
    for (let i = 1; i < matches.length; i++) {
      const word = matches[i][0];
      if (isCapitalized(word) || word.length < 3) continue;
      const own = lexicon.analyses(word);
      if (own.some(({ tag }) => !tag.startsWith("VER:") || tag.startsWith("VER:INF") || tag.includes("PA2"))) continue;
      const following = matches[i + 1];
      if (following && isCapitalized(following[0])) continue;
      const nounsHere = nounReadings(lexicon, capitalize(word));
      if (!nounsHere.length) continue;
      const adjective = matches[i - 1][0];
      if (isCapitalized(adjective) && i > 1) continue;
      const gap = clause[0].slice(matches[i - 1].index + adjective.length, matches[i].index);
      if (!/^[ \t]+$/u.test(gap)) continue;
      const modifiers = lexicon.analyses(adjective.toLowerCase()).flatMap(({ tag }) => {
        const match = modifierTag.exec(tag);
        return match ? [{ grammaticalCase: match[1], number: match[2], gender: match[3], strong: tag.endsWith(":SOL") || tag.includes(":SOL:") }] : [];
      });
      if (!modifiers.length) continue;
      const before = matches[i - 2];
      const determiners = before ? lexicon.analyses(before[0].toLowerCase()).flatMap(({ tag }) => {
        const det = determinerTag.exec(tag);
        return det ? [{ grammaticalCase: det[2], number: det[3], gender: det[4] }] : [];
      }) : [];
      const clauseInitial = i === 1;
      if (!clauseInitial && !determiners.length) continue;
      const agrees = nounsHere.some(noun => modifiers.some(mod => mod.grammaticalCase === noun.grammaticalCase
        && mod.number === noun.number && genderMatches(mod.gender, noun.gender)
        && (clauseInitial ? mod.strong : determiners.some(det => det.grammaticalCase === noun.grammaticalCase
          && det.number === noun.number && genderMatches(det.gender, noun.gender)))));
      if (!agrees) continue;
      const start = clause.index + matches[i].index;
      issues.push({ id: "DE_NOMEN_GROSS", start, end: start + word.length, original: word,
        suggestions: [capitalize(word)], kind: "grammar", preferred: true,
        message: "Nach diesem Adjektiv steht ein Nomen. Es wird großgeschrieben." });
    }
  }
  return issues;
}
