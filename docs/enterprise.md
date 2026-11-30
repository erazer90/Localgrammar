# Unternehmenseinsatz

Local Grammar Pro prüft vollständig auf dem Gerät. Es gibt keinen Server und kein Konto, und Texte verlassen den Browser nicht. Administratoren steuern die Erweiterung über Browserrichtlinien. Die Werte liest die Erweiterung aus `storage.managed`. Eine gesetzte Richtlinie hat Vorrang vor der Einstellung der Nutzerin oder des Nutzers und wird in der Oberfläche als von der Organisation verwaltet angezeigt.

## Richtlinien

| Schlüssel | Typ | Wirkung |
| --- | --- | --- |
| `enabled` | Boolean | Prüfung global ein- oder ausschalten |
| `showInline` | Boolean | Markierungen in Textfeldern |
| `styleHints` | Boolean | Stil- und Typografiehinweise |
| `groupSuggestions` | Boolean | Gebündelte Korrekturen benachbarter Fehler |
| `fixAll` | Boolean | Schaltfläche „Alle korrigieren“ mit vollständigen Fassungen |
| `language` | String | `de`, `en`, `en-GB` oder `auto` |
| `pausedSites` | Liste | Hostnamen ohne Prüfung, z. B. Fachverfahren oder Webmailer mit eigener Prüfung |
| `ignoredRules` | Liste | Regel-IDs, die organisationsweit ausgeblendet werden |
| `organizationDictionary` | Liste | Fachbegriffe, Einrichtungs- und Produktnamen, die als richtig gelten |
| `disablePersonalDictionary` | Boolean | Sperrt eigene Wörterbucheinträge |
| `engineIdleMinutes` | Ganzzahl 1–480 | Leerlaufzeit, nach der die Engine ihren Arbeitsspeicher freigibt (Standard 15) |

Listen aus der Richtlinie werden mit den Einträgen der Nutzer zusammengeführt. Richtlinieneinträge lassen sich nicht entfernen. Das Schema liegt in [managed_schema.json](../managed_schema.json).

## Arbeitsspeicher und Startzeit

Die Engine belegt nach dem Laden der deutschen Sprachdaten etwa 440 MB Arbeitsspeicher, bei Deutsch und Englisch im Automatikmodus etwa 720 MB. Das Laden dauert auf aktueller Hardware 10 bis 14 Sekunden. Es beginnt, sobald ein Textfeld den Fokus erhält. Bis dahin erscheinen lokale Basishinweise. Bei fester Sprache hält die Erweiterung nur eine Engine im Speicher.

Auf Terminalservern und Multisession-Hosts (RDS, Azure Virtual Desktop, Citrix) fällt der Speicher pro aktiver Sitzung an. Eine kurze `engineIdleMinutes` von 5 bis 10 Minuten gibt den Speicher in Pausen schneller frei. Danach braucht die nächste Prüfung den vollen Ladevorgang. Die Sprache sollte dort fest auf `de` stehen.

## Chrome und Edge

Die Erweiterung wird als entpackte Erweiterung oder über einen eigenen Update-Server verteilt. Für die Richtlinien wird die Erweiterungs-ID benötigt. Sie steht unter `chrome://extensions` bzw. `edge://extensions` bei aktiviertem Entwicklermodus.

Windows-Registrierung (Chrome, analog unter `Software\Policies\Microsoft\Edge\3rdparty` für Edge):

```reg
Windows Registry Editor Version 5.00

[HKEY_LOCAL_MACHINE\SOFTWARE\Policies\Google\Chrome\3rdparty\extensions\<ERWEITERUNGS-ID>\policy]
"language"="de"
"styleHints"=dword:00000000
"engineIdleMinutes"=dword:0000000a

[HKEY_LOCAL_MACHINE\SOFTWARE\Policies\Google\Chrome\3rdparty\extensions\<ERWEITERUNGS-ID>\policy\pausedSites]
"1"="fachverfahren.example.org"

[HKEY_LOCAL_MACHINE\SOFTWARE\Policies\Google\Chrome\3rdparty\extensions\<ERWEITERUNGS-ID>\policy\organizationDictionary]
"1"="Eingliederungshilfe"
"2"="Wohnbereichsleitung"
```

In Intune lassen sich dieselben Werte über ein benutzerdefiniertes OMA-URI-Profil oder per ADMX-Ingestion setzen. Unter macOS werden sie in einer Konfiguration für `com.google.Chrome.extensions.<ERWEITERUNGS-ID>` hinterlegt.

## Firefox

Firefox installiert nur signierte Erweiterungen. Das Release enthält eine signierte XPI, sobald im Repository die AMO-API-Schlüssel `AMO_JWT_ISSUER` und `AMO_JWT_SECRET` als Secrets hinterlegt sind. Die Signatur erfolgt im nicht gelisteten Kanal für die eigene Verteilung. Die ID lautet `local-grammar-pro@erazer90.github.io`. Firefox ab Version 128 (ESR) wird unterstützt.

`policies.json` installiert die Erweiterung und setzt die Richtlinien:

```json
{
  "policies": {
    "ExtensionSettings": {
      "local-grammar-pro@erazer90.github.io": {
        "installation_mode": "force_installed",
        "install_url": "https://intranet.example.org/software/LocalGrammarPro-firefox-signed.xpi"
      }
    },
    "3rdparty": {
      "Extensions": {
        "local-grammar-pro@erazer90.github.io": {
          "language": "de",
          "engineIdleMinutes": 10,
          "pausedSites": ["fachverfahren.example.org"],
          "organizationDictionary": ["Eingliederungshilfe", "Wohnbereichsleitung"]
        }
      }
    }
  }
}
```

Unter Firefox läuft die Prüfung in einer dauerhaften Hintergrundseite (Manifest V2), weil Firefox keine Offscreen-Dokumente kennt und eine kurzlebige Hintergrundseite die geladene Engine nach kurzer Zeit verwerfen würde.

## Datenschutz

Die Erweiterung lädt nichts nach und sendet nichts. Die Content Security Policy beschränkt Verbindungen auf die Erweiterung selbst. Felder für Passwörter, Einmalcodes und Zahlungsdaten sowie Bereiche mit `data-local-grammar-ignore` werden nicht geprüft. Details stehen in [PRIVACY.md](../PRIVACY.md).
