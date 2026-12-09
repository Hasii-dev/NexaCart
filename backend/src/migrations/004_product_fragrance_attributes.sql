ALTER TABLE products
  ADD COLUMN IF NOT EXISTS fragrance_concentration VARCHAR,
  ADD COLUMN IF NOT EXISTS scent_family VARCHAR;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'products_fragrance_concentration_check'
      AND conrelid = 'products'::regclass
  ) THEN
    ALTER TABLE products
      ADD CONSTRAINT products_fragrance_concentration_check
      CHECK (
        fragrance_concentration IS NULL OR fragrance_concentration IN (
          'Parfum',
          'Eau de Parfum (EDP)',
          'Eau de Toilette (EDT)',
          'Eau de Cologne (EDC)',
          'Attar',
          'Body Mist'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'products_scent_family_check'
      AND conrelid = 'products'::regclass
  ) THEN
    ALTER TABLE products
      ADD CONSTRAINT products_scent_family_check
      CHECK (
        scent_family IS NULL OR scent_family IN (
          'Floral',
          'Woody',
          'Fresh',
          'Oriental',
          'Citrus',
          'Fruity',
          'Aquatic',
          'Gourmand'
        )
      );
  END IF;
END $$;
