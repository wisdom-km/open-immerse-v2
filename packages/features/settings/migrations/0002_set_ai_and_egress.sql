CREATE UNIQUE INDEX set_providers_one_multimodal
ON set_providers (purpose)
WHERE purpose = 'multimodal';

CREATE UNIQUE INDEX set_providers_one_translation
ON set_providers (purpose)
WHERE purpose = 'translation';

CREATE TABLE set_egress_prompt (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  enabled INTEGER NOT NULL CHECK (enabled IN (0, 1))
);

INSERT INTO set_egress_prompt (id, enabled) VALUES (1, 1);

CREATE TABLE set_egress_consents (
  vendor_id TEXT NOT NULL,
  capability TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('granted', 'refused')),
  host TEXT NOT NULL,
  sends TEXT NOT NULL,
  answered_at TEXT NOT NULL,
  PRIMARY KEY (vendor_id, capability)
);

CREATE TABLE set_egress_trusted_hosts (
  host TEXT PRIMARY KEY
);
