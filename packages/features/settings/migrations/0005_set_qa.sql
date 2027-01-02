CREATE UNIQUE INDEX set_providers_one_qa
ON set_providers (purpose)
WHERE purpose = 'qa';
