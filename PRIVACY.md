# Datenschutz

Stand 30. November 2026. Diese Beschreibung gilt ab Version 4.3.0 für Chrome, Edge und Firefox.

## Welche Texte verarbeitet werden

Die aktivierte Inline-Prüfung liest bis zu 48.000 UTF-16-Codeeinheiten am Anfang des gerade fokussierten, unterstützten Eingabefelds auf HTTP- und HTTPS-Websites, auch in eingebetteten Frames. Die Erweiterung übergibt den Text abschnittsweise an den lokalen Worker und beginnt in der Nähe des Cursors. Textabschnitte und Ergebnisse können im Arbeitsspeicher liegen. Unveränderte Abschnitte des aktiven Felds werden aus dem Arbeitsspeicher wiederverwendet, bis der Fokus das Feld verlässt oder sich die Einstellungen ändern.

Passwortfelder, schreibgeschützte und deaktivierte Felder sowie Felder mit sensiblen `autocomplete`-Angaben (Benutzername, Passwort, Einmalcode, Kreditkarte) werden von der Inline-Prüfung ausgeschlossen. Das gilt auch für entsprechend markierte bearbeitbare Bereiche. Eine Website kann ein Feld oder einen übergeordneten Bereich mit dem Attribut `data-local-grammar-ignore` ausschließen, auch innerhalb zugänglicher Shadow-DOMs. Ausgeschlossene Teilbereiche eines Editors werden beim Erfassen des Texts übersprungen.

Diese Erkennung kann unbeschriftete sensible Inhalte nicht zuverlässig erkennen. Pausiere die Erweiterung für vertrauliche Websites oder schalte die Prüfung vor der Eingabe aus. Im Popup lässt sich die Prüfung global und pro Hostnamen deaktivieren; Subdomains werden separat verwaltet. Chrome erlaubt zusätzlich, den Websitezugriff der Erweiterung einzuschränken.

## Richtlinien der Organisation

Ab Version 4.3.0 liest die Erweiterung Einstellungen, die eine Organisation über Browserrichtlinien vorgibt (`storage.managed`). Dazu gehören ein Organisationswörterbuch und ausgenommene Websites. Diese Werte bleiben im Browser und werden wie die eigenen Einstellungen nur lokal verwendet. Die Erweiterung meldet nichts an die Organisation zurück.

## Alles korrigieren

Die Fassungen für „Alles korrigieren“ entstehen aus den lokal berechneten Hinweisen im Arbeitsspeicher der Seite. Sie werden nicht gespeichert.

## Lokale Speicherung

In `chrome.storage.local` liegen die Aktivierung, die Sprache, die Inline-Einstellung, das persönliche Wörterbuch, ignorierte Regeln und pausierte Hostnamen. Diese Erweiterung verwendet dafür keine Chrome-Synchronisierung. Wörterbuch und Hostliste können persönliche Informationen enthalten. Einträge können auf der Optionsseite entfernt werden. Beim Entfernen der Erweiterung löscht Chrome deren Erweiterungsspeicher.

Bei **Auswahl prüfen** wird der von Chrome bereitgestellte markierte Text ausdrücklich an die Erweiterung übergeben, auch wenn die automatische Feldprüfung diesen Bereich ausschließt. Bis zu 12.002 UTF-16-Codeeinheiten, der Hostname und ein Zeitstempel werden vorübergehend in `chrome.storage.session` abgelegt. Der Bericht entfernt diese Übergabe beim Lesen. Nach 60 Sekunden wird sie nicht mehr angenommen; ungelesene Einträge werden bei der nächsten Auswahlprüfung bereinigt oder beim Beenden der Browsersitzung von Chrome gelöscht. Das ist keine garantierte Löschung nach genau 60 Sekunden. Ein geöffneter Bericht zeigt die Hinweise bis zum Schließen seines Tabs.

## Netzwerk und Berechtigungen

Der Erweiterungscode enthält keinen externen Prüfdienst, keine Telemetrie und keine Werbung. Engine und Sprachpakete werden aus den mitgelieferten Erweiterungsdateien geladen. Die Sicherheitsrichtlinie der Erweiterungsseiten beschränkt Verbindungen auf den eigenen Erweiterungsursprung. Die Prüfung benötigt kein Konto und keinen API-Schlüssel. Das Verhalten der besuchten Websites, anderer Erweiterungen und von Chrome selbst wird dadurch nicht eingeschränkt.

| Zugriff | Zweck |
| --- | --- |
| Inhaltsskripte auf HTTP/HTTPS, einschließlich Frames | Unterstützte Eingabefelder prüfen und Korrekturen anzeigen |
| `storage` | Einstellungen und die vorübergehende Auswahlübergabe speichern |
| `activeTab` | Den aktuellen Hostnamen für den Website-Schalter im Popup lesen |
| `contextMenus` | Den Befehl zur ausdrücklichen Auswahlprüfung anbieten |
| `offscreen` (nur Chrome und Edge) | Die lokale WASM-Prüfung in einem gemeinsamen Worker ausführen. Firefox nutzt dafür die Hintergrundseite der Erweiterung. |

Die Erweiterung verändert Text nur beim Auswählen eines Korrekturvorschlags oder einer Fassung unter „Alles korrigieren“. Prüfe Vorschläge vor der Übernahme; automatisierte Sprachprüfung kann Fehler übersehen oder unpassende Änderungen empfehlen.
