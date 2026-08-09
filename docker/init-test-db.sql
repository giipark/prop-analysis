SELECT 'CREATE DATABASE prop_analysis_test OWNER prop_analysis'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'prop_analysis_test')\gexec
