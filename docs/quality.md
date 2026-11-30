# Deutsche Prüfqualität

Der Benchmark vergleicht die gebündelte Offline-Engine mit früheren Releases und optional mit der lokalen LanguageTool-Kommandozeile. Beide prüfen Deutsch (Deutschland) mit Standardregeln für Rechtschreibung und Grammatik. Stil- und Typografiehinweise werden aus der Auswertung ausgeschlossen. [LanguageTool 6.8](https://github.com/languagetool-org/languagetool/tree/v6.8) · [Offizielles CLI-Archiv](https://repo.maven.apache.org/maven2/org/languagetool/languagetool-standalone/6.8/languagetool-standalone-6.8.zip)

## Reproduzieren

```bash
npm ci
git worktree add --detach ../localgrammar-4.1.3 v4.1.3
npm run benchmark:de -- --languagetool /pfad/zu/LanguageTool-6.8/languagetool-commandline.jar \
  --output basisfaelle-v4.2.0.json
npm run benchmark:de -- --engine ../localgrammar-4.1.3 --output basisfaelle-v4.1.3.json
```

Die mitgelieferten Beispiele decken bekannte Fehler und korrekte Texte aus Büro, Support und Alltag ab. Für einen unabhängigen Vergleich lässt sich die Datei `fm-test.m2` aus dem Falko-MERLIN-Datenarchiv mitgeben. Der Benchmark verwendet die Korrekturen des ersten Annotators. Die Auswahl mit `--sample` ist deterministisch. Der Bericht enthält Prüfsummen für Daten, Auswahl und Engine. [Daten und Lizenzhinweise](https://github.com/adrianeboyd/boyd-wnut2018) · [Veröffentlichung](https://aclanthology.org/W18-6111/)

```bash
npm run benchmark:de -- --corpus /pfad/zu/fm-test.m2 --sample 350 \
  --languagetool /pfad/zu/LanguageTool-6.8/languagetool-commandline.jar \
  --output falko-merlin-v4.2.0.json
npm run benchmark:de -- --corpus /pfad/zu/fm-test.m2 --sample 350 \
  --engine ../localgrammar-4.1.3 --output falko-merlin-v4.1.3.json
```

Jede Korrektur zählt einmal, wenn Position und Ersatztext nach Entfernen unveränderter Zeichen mit der Annotation übereinstimmen. Der Bericht zählt den ersten Vorschlag separat. Er erfasst auch Hinweise in Sätzen ohne annotierte Fehler sowie lokale Laufzeiten beim Kaltstart und bei geladener Engine. Falko-MERLIN enthält Lernertexte. Eine Annotation kann gültige alternative Korrekturen auslassen. Die Werte gelten für diese Stichprobe und LanguageTool 6.8 Open Source.

## Ergebnisse für 4.2.0

| Messung | Local Grammar Pro 4.1.3 | Local Grammar Pro 4.2.0 | LanguageTool 6.8 |
| --- | ---: | ---: | ---: |
| Gezielte Beispiele mit korrektem ersten Vorschlag | 33 / 46 | 46 / 46 | 24 / 46 |
| Gezielte korrekte Kontrollsätze mit einem Hinweis | 0 / 50 | 0 / 50 | 0 / 50 |
| Falko-MERLIN mit passendem Vorschlag | 225 / 866 | 228 / 866 | 215 / 866 |
| Falko-MERLIN mit korrektem ersten Vorschlag | 185 / 866 | 188 / 866 | 176 / 866 |
| Rechtschreibung in Falko-MERLIN, erster Vorschlag | 120 / 220 | 120 / 220 | 118 / 220 |
| Grammatik in Falko-MERLIN, erster Vorschlag | 41 / 348 | 43 / 348 | 41 / 348 |
| Zeichensetzung in Falko-MERLIN, erster Vorschlag | 22 / 136 | 23 / 136 | 15 / 136 |
| Falko-MERLIN-Sätze ohne annotierten Fehler mit einem Hinweis | 8 / 77 | 8 / 77 | 4 / 77 |

Die Stichprobe enthält 350 Sätze. Sie zeigt einen Zuwachs bei Grammatik und Zeichensetzung gegenüber 4.1.3. Bei der Rechtschreibung bleibt die Trefferzahl auf dem unabhängigen Test unverändert. Die gezielten Beispiele prüfen bekannte Fälle und werden als Regressionstest ausgeführt. Aussagen über allgemeine Fehlererkennung brauchen zusätzliche unabhängige Texte aus realen Arbeitsabläufen.

## Deutsche Bürotexte

[Bürotexte v1](../tests/fixtures/de-office-v1.json) umfasst 60 eigens geschriebene Texte, je 20 E-Mails, Support-Tickets und Webformulare. Je Textsorte sind zehn Beispiele ohne annotierten Fehler dabei. Die Annotationen entstanden vor dem ersten Vergleich und erlauben mehrere Varianten, wo sie dieselbe Aussage bewahren. Der Korpus liegt getrennt von den bisherigen Regressionstests. Die Texte sind fiktiv und bilden eine erste Stichprobe für diese Arbeitsabläufe.

```bash
LT_JAR=/pfad/zu/LanguageTool-6.8/languagetool-commandline.jar
npm run benchmark:de:office -- --languagetool "$LT_JAR" \
  --output /tmp/buerotexte-v1.json --review-output /tmp/buerotexte-review.json
```

Der Review-Export enthält den Eingabetext, die markierte Stelle, die Regel und die Vorschläge zu jedem Hinweis ohne passende Referenzkorrektur. Der Export bleibt lokal. Setze `falseAlarm` auf `true`, wenn die markierte Stelle im Kontext korrekt ist, und auf `false`, wenn tatsächlich ein Fehler vorliegt. Ein falscher Ersatz für einen echten Fehler zählt bei der Auswertung der Vorschläge. Mit `note` lässt sich das Urteil begründen. Gültige Alternativkorrekturen können in einer neuen, für beide Prüfer identischen Korpusversion als akzeptierte Ersatztexte ergänzt werden.

```bash
npm run benchmark:de:office -- --languagetool "$LT_JAR" \
  --review /tmp/buerotexte-review.json --output /tmp/buerotexte-geprueft.json
```

Der Bericht weist bestätigte Fehlalarme pro 1.000 Wörter erst aus, wenn alle Kandidaten des jeweiligen Prüfers bewertet sind. Für die nächste Version sind auf demselben Korpus mindestens so viele passende erste Vorschläge und höchstens so viele bestätigte Fehlalarme pro 1.000 Wörter wie bei der lokalen LanguageTool-Referenz das Ziel.

### Erste Messung

Für die 60 Texte mit 883 Wörtern liegen [alle vier manuellen Urteile](../tests/fixtures/de-office-v1-review.json) vor. Dieselbe Bewertung lässt sich mit `--review tests/fixtures/de-office-v1-review.json` und LanguageTool 6.8 wieder einlesen.

| Messung | Local Grammar Pro 4.2.1 | LanguageTool 6.8 Open Source |
| --- | ---: | ---: |
| Passender erster Vorschlag | 22 / 31 | 17 / 31 |
| Passender Vorschlag an beliebiger Position | 22 / 31 | 19 / 31 |
| Grammatik, erster Vorschlag | 4 / 9 | 3 / 9 |
| Rechtschreibung, erster Vorschlag | 10 / 11 | 8 / 11 |
| Zeichensetzung, erster Vorschlag | 8 / 11 | 6 / 11 |
| Bestätigte Fehlalarme | 2 | 0 |
| Bestätigte Fehlalarme pro 1.000 Wörter | 2,27 | 0 |

Local Grammar Pro meldet fälschlich Großschreibung bei „zum nächstmöglichen Zeitpunkt“ und nach einer E-Mail-Anrede, deren Komma fehlt. Bei der Fehlererkennung fallen verpasste Fälle mit nachgestelltem Subjekt auf, etwa „Nach dem Speichern erscheint zwei identische Einträge“.

## Ergebnisse für 4.3.0

Gemessen mit LanguageTool 6.8 Open Source (lokale Kommandozeile, Deutsch (Deutschland), Standardregeln) als Referenz. [Bürotexte v2](../tests/fixtures/de-office-v2.source.js) umfasst 80 neue fiktive Texte, davon 41 ohne Fehler. Er wurde vor den Regeländerungen für 4.3.0 geschrieben und eingefroren (Commit „Bürotexte v2 als eingefrorenen Vergleichskorpus anlegen“). Die Werte für 4.2.1 stammen aus derselben Sitzung.

| Messung | 4.2.1 | 4.3.0 | LanguageTool 6.8 |
| --- | ---: | ---: | ---: |
| Bürotexte v2, passender erster Vorschlag | 20 / 42 | 40 / 42 | 19 / 42 |
| Bürotexte v2, Grammatik | 2 / 18 | 17 / 18 | 2 / 18 |
| Bürotexte v2, Zeichensetzung | 10 / 15 | 15 / 15 | 10 / 15 |
| Bürotexte v2, Rechtschreibung | 8 / 9 | 8 / 9 | 7 / 9 |
| Bürotexte v2, fehlerfreie Texte mit Hinweis | 1 / 41 | 0 / 41 | 0 / 41 |
| Bürotexte v1, passender erster Vorschlag | 22 / 31 | 31 / 31 | 17 / 31 |
| Bürotexte v1, bestätigte Fehlalarme | 2 | 0 | 0 |
| Gezielte Beispiele, erster Vorschlag | 46 / 46 | 46 / 46 | 24 / 46 |

Zusätzlich bleiben 124 korrekte, bewusst schwierige Sätze aus Büro und Sozialwirtschaft ohne Hinweis ([Liste](../tests/fixtures/de-clean-office.txt)). Darunter sind vorangestellte Objekte, Imperative, Mengenangaben und Namen als Subjekt.

Grenzen der Messung: Bürotexte v1 diente als Entwicklungsgrundlage für 4.3.0, dort ist der Abstand deshalb nicht aussagekräftig. Bürotexte v2 und die Kontrollsätze stammen vom selben Autor wie die Regeln. Ein unabhängiger Vergleich auf Falko-MERLIN und auf echten, anonymisierten Texten aus dem Einsatz steht für 4.3.0 noch aus. Die Kaltstartzeit liegt unverändert bei 10 bis 12 Sekunden, die Prüfung danach bei p50 16 bis 34 ms je Text.

## Browserprüfung

Die Playwright-Suite lädt die Erweiterung in ein frisches Browserprofil und verwendet lokale Testseiten. Sie prüft Klicks auf die Wortfläche, Korrekturen und Rückgängig, Modal-Editoren, das Toolbar-Popup, Scrollen, Skalierung und Tabwechsel. Sie überprüft auch, ob eine Korrektur hinter der bisherigen 12.000er-Grenze funktioniert und ob ein Vorschlag nach einer Änderung am Feld verworfen wird. [Befehle für Chromium und Edge](../CONTRIBUTING.md)
