# SolarGest — Functional Screen Specification

**Version:** 1.1  
**Purpose:** Define the screens, information displayed, user actions, forms, and expected interactions before visual design and React implementation.

This document describes **what each screen must do**, not how it should look. It intentionally does not prescribe colours, typography, spacing, component styling, or a visual theme.

## 1. Scope and source of truth

This specification is based on the current SolarGest assets:

- `SolarGest_conception_v2.md` (the reduced-scope dossier)
- `SolarGest_cas_utilisation.puml`
- `SolarGest_classes.puml`
- `SolarGest_api_v1.yaml`

The application has two human roles:

- **Administrator:** manages clients, solar plants, equipment and contracts; records consumption; monitors production; handles alerts; generates reports.
- **Client:** views their own contracts and consumption; generates consumption reports for their own contracts.

The **simulator is an external system**, not a human user of the web interface. It sends production readings to the API using an API key. Therefore, there is no simulator screen in the React application.

The interface language for the first version is French. Screen names below are written in French to match the project scope. Code identifiers can remain in English.

## 2. Global application behaviour

### 2.1 Authentication and access

- Every application screen except the login screen requires authentication.
- There is no public registration screen.
- After login, the application identifies the user's role and displays the corresponding area.
- Administrator-only navigation and actions must not be shown to clients.
- Hiding a control in React is not an authorisation mechanism: the API must enforce permissions.
- A disabled client account cannot log in.
- Logout must end the current authenticated session.
- A user who must change a temporary password must be sent to the password-change screen before accessing other application functions. The server also enforces this: until the password is changed, every API call except `GET /moi`, `PUT /moi/mot-de-passe` and `POST /auth/deconnexion` answers `403` with the code `MOT_DE_PASSE_A_CHANGER`. If the application receives that code on any screen, it sends the user to AUTH-02.
- If the application receives `401 NON_AUTHENTIFIE` on a protected screen (expired or revoked token), it returns the user to AUTH-01.

### 2.2 Shared interaction states

Every screen that loads or submits data should account for these functional states where relevant:

- **Loading:** data is being requested or an action is being processed.
- **Empty:** the request succeeded but there are no records to display.
- **Error:** the request failed; show a useful message and allow retry where appropriate.
- **Validation error:** identify fields that need correction.
- **Success:** confirm that the requested operation completed.
- **Confirmation:** ask before consequential actions such as deactivating a client or marking an alert as treated.
- **Permission denied / not found:** handle API responses without exposing data the user is not authorised to see. A client who asks for another client's contract receives "not found", the same as for a contract that does not exist.

These are behavioural requirements, not visual design instructions.

### 2.3 Common account controls

Authenticated areas should provide access to:

- The current user's account information where needed.
- Change password.
- Logout.

No profile-editing feature is specified for the first version. The account screen should therefore not offer editing of the user's name, email, telephone number, or address unless the project scope is changed.

### 2.4 Dates, periods and lists

- Date filters (`du`, `au`) are calendar dates interpreted in the `Africa/Casablanca` time zone. Timestamps returned by the API are in UTC and are displayed in that time zone.
- Consumption is recorded **per month**; a consumption record's `periode` is the first day of its month. The UI should present it as a month (for example "mars 2026"), not as a day.
- Lists are not paginated in the first version.
- A `null` value for production or consumption means "no data", and must be displayed as such, never as 0.

## 3. Screen inventory

| ID | Screen | Access |
|---|---|---|
| AUTH-01 | Connexion | Public |
| AUTH-02 | Changer le mot de passe | Administrator and Client |
| ADM-01 | Tableau de bord | Administrator |
| ADM-02 | Liste des clients | Administrator |
| ADM-03 | Créer un client | Administrator |
| ADM-04 | Détail / modifier un client | Administrator |
| ADM-05 | Liste des centrales | Administrator |
| ADM-06 | Créer une centrale | Administrator |
| ADM-07 | Détail / modifier une centrale | Administrator |
| ADM-08 | Liste des équipements | Administrator |
| ADM-09 | Ajouter un onduleur | Administrator |
| ADM-10 | Modifier un équipement | Administrator |
| ADM-11 | Liste des contrats | Administrator |
| ADM-12 | Créer un contrat | Administrator |
| ADM-13 | Détail / modifier un contrat | Administrator |
| ADM-14 | Relevés de production | Administrator |
| ADM-15 | Liste des alertes | Administrator |
| ADM-16 | Saisie des consommations | Administrator |
| ADM-17 | Consommations d'un contrat | Administrator |
| ADM-18 | Exporter un rapport de production | Administrator |
| ADM-19 | Exporter un rapport de consommation | Administrator |
| CLI-01 | Mes contrats | Client |
| CLI-02 | Ma consommation | Client |
| CLI-03 | Exporter mon rapport de consommation | Client |
| ACC-01 | Mon compte | Administrator and Client |

The inventory separates list, create, and detail/edit tasks where they have different forms or workflows. They may later be implemented as one React page with drawers, dialogs, tabs, or nested routes; that is an implementation decision, not a requirement of this document.

---

# 4. Authentication and shared account screens

## AUTH-01 — Connexion

**Purpose:** Allow an active administrator or client to access SolarGest.

**Information / fields**
- Email address.
- Password.

**Actions**
- `Se connecter`: submit the credentials.
- Password visibility toggle may be provided as a usability control.
- No registration link.
- No forgotten-password flow: email-based password reset is outside the first-version scope.

**Behaviour**
- On successful login, route the user according to their role.
- If the account has `doit_changer_mot_de_passe = true`, route to AUTH-02 and prevent access to the rest of the application until the password is changed.
- If login fails, show a generic authentication error. Do not reveal whether the email address exists.
- If the credentials are correct but the account is disabled, show that the account is disabled and that the administrator must be contacted.
- After 5 failed attempts for the same email, the API blocks login for 15 minutes; show the waiting time returned by the API.

**API mapping**
- `POST /auth/connexion` (the response contains the user, including `doit_changer_mot_de_passe`, so a separate `GET /moi` is not needed right after login).
- `GET /moi` is used to restore the session when the application is reopened with a stored token.

## AUTH-02 — Changer le mot de passe

**Purpose:** Let a user change their password. This is mandatory on first login with a temporary password.

**Information / fields**
- Current password.
- New password.
- Confirm new password.

**Actions**
- `Enregistrer le nouveau mot de passe`.
- `Annuler` may be offered only when the user is not in the mandatory first-login flow. In the mandatory flow, the user must complete the change before continuing.

**Validation / behaviour**
- Current password is required; an incorrect current password is reported on that field.
- New password must meet the API's minimum length of 10 characters.
- Confirmation must match the new password.
- Show API validation errors next to the relevant fields where possible.
- On success, update the authenticated state (`doit_changer_mot_de_passe` becomes false) and send the user to their role's home screen.

**API mapping**
- `PUT /moi/mot-de-passe`

## ACC-01 — Mon compte

**Purpose:** Provide a simple account area for common account actions.

**Information**
- Name.
- Email.
- Role.
- Account status, if useful to display.

**Actions**
- `Changer le mot de passe` → AUTH-02.
- `Se déconnecter` → end the session and return to AUTH-01.

**Scope restriction**
- Do not add profile editing or account deletion. These functions are not included in the current scope.

**API mapping**
- `GET /moi`
- `POST /auth/deconnexion`
- `PUT /moi/mot-de-passe`

---

# 5. Administrator screens

## ADM-01 — Tableau de bord

**Purpose:** Give the administrator an overview of production, consumption, and unresolved alerts.

**Information**
- Selected reporting period (the current month by default).
- Total production in kWh for the selected period.
- Total consumption in kWh for the selected period (sum of the monthly consumption records of the months that overlap the period).
- Production by solar plant.
- Consumption by solar plant.
- Number of unresolved alerts (all unresolved alerts, whatever the period).
- A clear indication of the selected date range.

**Controls / actions**
- Date-from filter.
- Date-to filter.
- `Appliquer` to refresh the dashboard for the selected period.
- Shortcuts to relevant areas, such as unresolved alerts, plants, or reports, may be provided if they navigate to existing screens.

**Behaviour**
- Refresh all dashboard indicators when the date range changes and is applied.
- A production or consumption value of `null` is displayed as "Aucune donnée", never as 0.
- The dashboard is an administrator screen. The current API contract does not define a client dashboard.

**API mapping**
- `GET /tableau-de-bord?du=...&au=...`

## ADM-02 — Liste des clients

**Purpose:** Let the administrator find and consult client accounts.

**Information per client**
- Name.
- Email.
- Telephone, when available.
- Address, when available.
- Account status: active or disabled.

**Controls / actions**
- `Créer un client` → ADM-03.
- Select a client / `Voir` → ADM-04.
- Search or filter controls may be added as local list usability features; they are not separately defined in the API contract.
- Do not provide a delete action. Client history and contracts are retained.

**API mapping**
- `GET /clients`

## ADM-03 — Créer un client

**Purpose:** Create a client account and define its temporary password.

**Fields**
- Name.
- Email.
- Telephone (optional).
- Address (optional).
- Temporary password.

**Actions**
- `Créer le client`.
- `Annuler` to return to ADM-02 without submitting.

**Behaviour**
- Email must be unique; a duplicate is reported on the email field.
- The temporary password must contain at least 10 characters according to the API contract.
- The new account is active and must require a password change at first login.
- After successful creation, show a confirmation reminding the administrator to give the temporary password to the client through an external channel (in person, by phone or by message). The application does not send an invitation email, and the API never returns the password, so the screen cannot show it again later.
- Do not imply that the application automatically emails the client.

**API mapping**
- `POST /clients`

## ADM-04 — Détail / modifier un client

**Purpose:** Consult a client record and manage the client's contact details and account state.

**Information**
- Name.
- Email (displayed; the current update operation does not allow changing it).
- Telephone.
- Address.
- Account status.
- The client's contracts may be shown by filtering the contract list (`GET /contrats`) on the client's id in the interface. This is a navigation choice; the API has no dedicated client-contract endpoint.

**Actions**
- `Modifier` / `Enregistrer les modifications`.
- `Désactiver le compte` when active.
- `Réactiver le compte` when disabled.
- `Réinitialiser le mot de passe`.
- Return to client list.

**Behaviour**
- The screen takes its data from the client list response (there is no `GET /clients/{id}`); it must still work when opened directly, by loading the list.
- Editing is limited to name, telephone, address, and status according to the current API schema.
- Confirm before changing account status.
- Deactivation must not delete the client, contracts, or history.
- A disabled client cannot log in; their active access tokens are revoked by the backend.
- Password reset means the administrator sets a new temporary password. The client must change it at their next login, and their current sessions are closed.
- The reset flow needs a temporary-password input and confirmation. The password is not displayed again after submission.

**API mapping**
- `PATCH /clients/{clientId}` for contact details and status.
- `POST /clients/{clientId}/reinitialisation-mot-de-passe` for password reset.

## ADM-05 — Liste des centrales

**Purpose:** Display and navigate the solar plants managed by SolarGest.

**Information per plant**
- Name.
- Location.
- Installed capacity in kW.
- Low-production threshold in kWh.

**Actions**
- `Ajouter une centrale` → ADM-06.
- Select a plant / `Voir` → ADM-07.
- A link to the plant's equipment or production readings may be provided.

**API mapping**
- `GET /centrales`

## ADM-06 — Créer une centrale

**Purpose:** Register a solar plant.

**Fields**
- Name.
- Location.
- Installed capacity (kW).
- Low-production threshold (kWh).

**Actions**
- `Créer la centrale`.
- `Annuler`.

**Validation / behaviour**
- Installed capacity must be greater than zero.
- Low-production threshold cannot be negative.
- The threshold belongs to the plant in the current model.
- On success, return to the plant list or open the new plant's detail.

**API mapping**
- `POST /centrales`

## ADM-07 — Détail / modifier une centrale

**Purpose:** Consult and update a solar plant.

**Information**
- Name.
- Location.
- Installed capacity.
- Low-production threshold.
- Associated equipment and contracts, obtained by filtering the equipment list (`GET /equipements`) and the contract list (`GET /contrats`) on the plant in the interface.

**Actions**
- `Modifier`.
- `Enregistrer les modifications`.
- `Consulter les équipements` → ADM-08 with the plant selected, if that filter is implemented.
- `Consulter les relevés` → ADM-14 for this plant.

**Behaviour**
- The screen takes its data from the plant list response (there is no `GET /centrales/{id}`).
- Only the fields supported by the update operation can be edited.
- Do not add deletion unless the project scope and API are deliberately extended.

**API mapping**
- `PATCH /centrales/{centraleId}`
- `GET /centrales`

## ADM-08 — Liste des équipements

**Purpose:** List the equipment installed in the solar plants.

**Information per equipment**
- Name.
- Serial number.
- Type.
- Associated plant (name).

**Actions**
- `Ajouter un onduleur` → ADM-09.
- Select an equipment record / `Modifier` → ADM-10.
- Filter by plant may be offered as a list usability feature; the plant is part of each equipment record.

**Scope restriction**
- The first version only creates measured equipment as inverters. Do not design a generic equipment-type creation workflow.

**API mapping**
- `GET /equipements`

## ADM-09 — Ajouter un onduleur

**Purpose:** Register an inverter under one solar plant.

**Fields**
- Name.
- Serial number.
- Solar plant.

**Actions**
- `Ajouter l'onduleur`.
- `Annuler`.

**Validation / behaviour**
- Serial number must be unique; a duplicate is reported on that field.
- An inverter must belong to exactly one plant.
- The plant selector should use existing plants; do not ask the administrator to type an arbitrary plant ID.
- A newly created inverter can receive readings from the external simulator, but the web interface does not manually create production readings.

**API mapping**
- `POST /equipements`

## ADM-10 — Modifier un équipement

**Purpose:** Update an equipment record.

**Information / fields**
- Name.
- Serial number.
- Associated plant (display-only in the current update schema).
- Type (display-only).

**Actions**
- `Enregistrer les modifications`.
- `Annuler`.

**Behaviour**
- The current API update operation supports changing only the name and serial number.
- Do not show controls for changing equipment type or moving it to another plant unless the API contract is changed.

**API mapping**
- `PATCH /equipements/{equipementId}`

## ADM-11 — Liste des contrats

**Purpose:** Let the administrator consult contracts linking clients to solar plants.

**Information per contract**
- Reference.
- Client (name).
- Solar plant (name).
- Start date.
- End date, if present.

**Actions**
- `Créer un contrat` → ADM-12.
- Select a contract / `Voir` → ADM-13.
- A link to the contract's consumption records may navigate to ADM-17.

**API mapping**
- `GET /contrats`

## ADM-12 — Créer un contrat

**Purpose:** Create a contract between an existing client and an existing solar plant.

**Fields**
- Contract reference.
- Client selector.
- Solar plant selector.
- Start date.
- End date (optional).

**Actions**
- `Créer le contrat`.
- `Annuler`.

**Validation / behaviour**
- Reference must be unique; a duplicate is reported on that field.
- Client and solar plant must be selected from existing records.
- The period must be valid; if an end date is supplied, it must not precede the start date.
- A contract is a contractual relationship between a client and a plant. It does not mean that the client is physically located at the plant.

**API mapping**
- `POST /contrats`

## ADM-13 — Détail / modifier un contrat

**Purpose:** Consult a contract and update its dates.

**Information**
- Reference.
- Client.
- Solar plant.
- Start date.
- End date.
- Related consumption records may be linked to ADM-17.

**Actions**
- `Modifier les dates`.
- `Enregistrer`.
- `Consulter les consommations` → ADM-17.

**Behaviour**
- The screen takes its data from the contract list response (there is no `GET /contrats/{id}`).
- The current API permits changing only the start and end dates.
- Reference, client, and solar plant are not editable through the current update operation.
- The server refuses date changes that would leave an already recorded consumption month outside the contract; show the validation error.

**API mapping**
- `PATCH /contrats/{contratId}`

## ADM-14 — Relevés de production

**Purpose:** Inspect production readings received from the external simulator for a selected plant and period.

**Controls**
- Solar plant selector.
- Start date (`Du`).
- End date (`Au`).
- `Rechercher` / `Appliquer les filtres`.

**Information per reading**
- Reading timestamp.
- Energy in kWh.
- Inverter name and serial number (included in each reading).
- The selected plant and requested period.

**Behaviour**
- The period cannot exceed 31 days; the interface should prevent a longer range and show the API validation error if it is submitted anyway.
- Readings are generated and sent by the simulator; the administrator does not manually add or edit them in this screen.
- Only inverter equipment has production readings.
- Plant production for a period is the sum of the readings of its inverters.
- Distinguish missing readings from readings whose measured energy is zero.
- If a reading causes an alert, the related alert should be accessible from ADM-15.

**API mapping**
- `GET /centrales/{centraleId}/releves?du=...&au=...`

## ADM-15 — Liste des alertes

**Purpose:** Monitor production anomalies and mark alerts as treated.

**Information per alert**
- Alert type: `PANNE` or `PRODUCTION_FAIBLE`.
- Status: `NON_TRAITEE` or `TRAITEE`.
- Creation date/time.
- Equipment name and serial number.
- Related plant name.
- Treatment date, for treated alerts.

**Controls**
- Status filter: all, unresolved, treated.
- `Marquer comme traitée` for an unresolved alert.
- Optional navigation to the associated plant or relevant production readings.

**Behaviour**
- Confirm before marking an alert as treated.
- Once treated, the alert status becomes `TRAITEE` and the treatment date is recorded by the backend.
- If the alert was already treated (for example by a second click or another session), the API answers with a conflict; refresh the list and show that it was already treated.
- The application must not create alerts manually from this screen.
- Alert generation is automatic when the production-reading rules are met:
  - Between 10:00 and 16:00 (Africa/Casablanca time, taken from the reading's timestamp), a zero reading can create a `PANNE` alert.
  - A positive reading below the configured threshold can create a `PRODUCTION_FAIBLE` alert.
  - A new alert of the same type is not created while an unresolved alert of that type exists for the same equipment.

**API mapping**
- `GET /alertes?statut=...`
- `POST /alertes/{alerteId}/traitement`

## ADM-16 — Saisie des consommations

**Purpose:** Allow the administrator to record the consumption of a contract for one month.

**Fields**
- Contract selector.
- Month (a month picker; sent as the first day of the month).
- Energy consumed (kWh).

**Actions**
- `Enregistrer la consommation`.
- `Annuler` / reset form.

**Validation / behaviour**
- Select an existing contract.
- Energy cannot be negative.
- The month must overlap the selected contract's validity period; otherwise the API reports a validation error.
- There is only one value per contract and month. If a value already exists for the chosen contract and month, ask for confirmation before replacing it (the existing value can be read from the contract's consumption list). On confirmation the API replaces the value.
- Consumption is entered manually by the administrator; it is not sent by the simulator.
- On success, confirm the saved value and provide a route to view the contract's consumption history.

**API mapping**
- `POST /consommations` (answers 201 when created and 200 when an existing value is replaced).
- `GET /contrats/{contratId}/consommations` to detect an existing value.

## ADM-17 — Consommations d'un contrat

**Purpose:** Consult consumption records for a selected contract.

**Information**
- Contract reference.
- Client.
- Associated solar plant.
- Selected date range.
- Consumption records by month.
- Total consumption for the selected range.

**Controls**
- Contract selector or contract context passed from ADM-13.
- Start date (`Du`).
- End date (`Au`).
- `Rechercher` / `Appliquer les filtres`.
- `Enregistrer une consommation` → ADM-16.
- `Exporter le rapport PDF` → ADM-19.

**Behaviour**
- The administrator may consult consumption for any contract.
- Show the month and energy value for each record. A month without a record is shown as "Aucune donnée", not as 0.
- The API returns the months that overlap the selected range. The total is calculated by the interface by adding the returned records; do not invent a backend aggregate.
- Respect the contract's validity period.

**API mapping**
- `GET /contrats/{contratId}/consommations?du=...&au=...`

## ADM-18 — Exporter un rapport de production

**Purpose:** Generate and download a production PDF for a selected solar plant and period.

**Fields / filters**
- Solar plant.
- Start date.
- End date.

**Actions**
- `Générer le PDF`.
- `Retour`.

**Expected PDF contents**
- Solar plant name.
- Selected period.
- Installed capacity.
- Total production for the period.
- Production by day.
- Summary table or chart.
- A day without any reading is marked "aucune donnée", distinct from a true zero production value.

**Behaviour**
- Validate that a plant and date range have been selected.
- The PDF is generated on demand by the server and downloaded as a file.
- The report is not stored as a persistent business record.
- PDF is the only export format in the first version.

**API mapping**
- `GET /rapports/production.pdf?centrale_id=...&du=...&au=...`

## ADM-19 — Exporter un rapport de consommation

**Purpose:** Generate and download a consumption PDF for a selected contract and period.

**Fields / filters**
- Contract.
- Start date.
- End date.

**Actions**
- `Générer le PDF`.
- `Retour`.

**Expected PDF contents**
- Client.
- Contract reference.
- Associated solar plant.
- Selected period.
- Total consumption.
- Detail by month.

**Behaviour**
- The administrator can select any contract.
- Validate the selected date range.
- The PDF is generated on demand and downloaded; it is not stored as a persistent business record.

**API mapping**
- `GET /rapports/consommation.pdf?contrat_id=...&du=...&au=...`

---

# 6. Client screens

## CLI-01 — Mes contrats

**Purpose:** Allow a client to view their own contracts.

**Information per contract**
- Contract reference.
- Associated solar plant (name).
- Start date.
- End date, if present.

**Actions**
- Select a contract / `Voir ma consommation` → CLI-02.
- `Exporter un rapport PDF` may navigate to CLI-03 with the selected contract preselected.

**Behaviour**
- Only contracts belonging to the authenticated client may be returned or displayed.
- The client cannot create, edit, or delete contracts.
- If the client has no contracts, show an empty state rather than an error.

**API mapping**
- `GET /moi/contrats`

## CLI-02 — Ma consommation

**Purpose:** Allow a client to view consumption records for one of their own contracts.

**Information**
- Contract reference.
- Associated solar plant.
- Selected period.
- Consumption records by month.
- Total consumption for the selected range.

**Controls**
- Contract selector, limited to the client's own contracts.
- Start date (`Du`).
- End date (`Au`).
- `Rechercher` / `Appliquer les filtres`.
- `Exporter le rapport PDF` → CLI-03.

**Behaviour**
- The client must never be able to view another client's contract or consumption by changing a URL or identifier.
- The server enforces ownership and answers "not found" for a contract that is not the client's; frontend filtering alone is insufficient.
- Display the month and energy value for each record; a month without a record is "Aucune donnée".
- The total is calculated by the interface from the returned records.

**API mapping**
- `GET /contrats/{contratId}/consommations?du=...&au=...`

## CLI-03 — Exporter mon rapport de consommation

**Purpose:** Let the client generate a consumption PDF for one of their own contracts.

**Fields / filters**
- Contract selector, restricted to the client's contracts.
- Start date.
- End date.

**Actions**
- `Générer le PDF`.
- `Retour`.

**Expected PDF contents**
- Client.
- Contract reference.
- Associated solar plant.
- Selected period.
- Total consumption.
- Detail by month.

**Behaviour**
- The client can export only their own consumption.
- The backend verifies contract ownership before generating the PDF and answers "not found" otherwise.
- The PDF is generated on demand and downloaded.
- No CSV or Excel export.

**API mapping**
- `GET /rapports/consommation.pdf?contrat_id=...&du=...&au=...`

---

# 7. External simulator — not a React screen

The simulator is an external integration. It is included here to clarify the boundary between the web interface and the backend.

**Request data**
- Inverter serial number.
- Reading timestamp.
- Energy in kWh.

**Backend behaviour**
- Authenticate the request with the simulator API key.
- Validate the inverter (unknown serial number: refused) and the reading.
- Refuse a duplicate reading (same inverter and timestamp) without overwriting the existing one.
- Store the reading.
- Evaluate the alert rules.
- Return the created reading and whether an alert was created.

**API mapping**
- `POST /simulateur/releves`

The administrator's ADM-14 screen only displays readings already received. It must not be treated as a manual reading-entry screen.

---

# 8. Navigation structure

This is a functional navigation proposal based on the use cases and role permissions. It does not prescribe visual layout.

## Administrator navigation

- Tableau de bord → ADM-01
- Clients → ADM-02
- Centrales → ADM-05
- Équipements → ADM-08
- Contrats → ADM-11
- Relevés de production → ADM-14
- Alertes → ADM-15
- Consommations → ADM-16 / ADM-17
- Rapports PDF
  - Rapport de production → ADM-18
  - Rapport de consommation → ADM-19
- Mon compte → ACC-01
- Changer le mot de passe → AUTH-02
- Se déconnecter → AUTH-01

## Client navigation

- Mes contrats → CLI-01
- Ma consommation → CLI-02
- Exporter un rapport PDF → CLI-03
- Mon compte → ACC-01
- Changer le mot de passe → AUTH-02
- Se déconnecter → AUTH-01

---

# 9. Decisions taken on the points left open in version 1.0

These points were open in version 1.0 of this document. They are now settled, with the smallest possible change to the scope, and are reflected in the dossier and in `SolarGest_api_v1.yaml`.

| Point | Decision |
|---|---|
| Client deactivation / reactivation | Done through `PATCH /clients/{clientId}` with the `statut` field; the backend revokes the client's tokens on deactivation. |
| Client list and detail data | `GET /clients` returns name, email, telephone, address, status and `doit_changer_mot_de_passe`; there is no detail endpoint, so the detail screen reuses the list. |
| Equipment and plant information | Each equipment record includes its plant (id and name). Each reading includes its inverter (id, name, serial number). Each contract includes the client and plant (id and name). |
| Alert context | Each alert includes the equipment (id, name, serial number) and the plant (id and name). |
| Client consumption access | `GET /contrats/{contratId}/consommations` and `GET /rapports/consommation.pdf` are open to administrators and clients; a client asking for a contract that is not theirs receives "not found". |
| Consumption period | One record per contract per month, `periode` being the first day of the month; saving the same month again replaces the value after confirmation. |
| Time zone | `Africa/Casablanca` for the alert rule and for date filters. |
| Dashboard response | Production and consumption values (totals and per plant) can be `null` ("no data"); unresolved alerts are counted regardless of the period; without dates the period is the current month. |
| Contract and client detail endpoints | Not added; detail screens use the list responses. |
| Password reset response | The API never returns a password. The administrator types the temporary password and communicates it to the client outside the application. |
| Forced password change | Enforced by the server (`403 MOT_DE_PASSE_A_CHANGER`), not only by React. |
| Duplicate readings | A second reading for the same inverter and timestamp is refused (`409 RELEVE_EXISTANT`). |

---

# 10. Decisions intentionally not made in this document

These are visual-design or implementation decisions and are deliberately left open:

- Colours, typography, icons, imagery, borders, shadows, and overall theme.
- Sidebar versus top navigation, exact page layout, and responsive breakpoints.
- Whether create/edit forms use separate routes, dialogs, drawers, or inline forms.
- Exact table styling, chart library, and component library.
- Final wording of every helper text and notification.
- Search and sorting behaviour in lists, which stay unpaginated.

Those decisions can be made during wireframing and visual design without changing the functional scope, except where a decision affects the data contract or business rules.

## 11. Recommended order for wireframing

A practical order is:

1. AUTH-01 Connexion and AUTH-02 Changer le mot de passe.
2. Shared application shell and role-specific navigation.
3. ADM-01 Tableau de bord.
4. Client management: ADM-02, ADM-03, ADM-04.
5. Plant and equipment management: ADM-05 to ADM-10.
6. Contract management: ADM-11 to ADM-13.
7. Production and alerts: ADM-14 and ADM-15.
8. Consumption: ADM-16 and ADM-17.
9. PDF export flows: ADM-18 and ADM-19.
10. Client area: CLI-01 to CLI-03.
11. ACC-01 Mon compte.

The first wireframes should validate the page structure and task flows. They do not need a final visual theme.
