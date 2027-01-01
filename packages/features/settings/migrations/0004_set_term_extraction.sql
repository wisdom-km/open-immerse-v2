CREATE UNIQUE INDEX set_providers_one_term_extraction
ON set_providers (purpose)
WHERE purpose = 'term-extraction';
