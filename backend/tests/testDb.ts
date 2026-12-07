// The tests use their own database, named like the real one plus "_test".
// That way running the tests can never touch the data you see in the portal.
function baseUrl(): URL {
    const value = process.env.DATABASE_URL;
    if (!value) {
      throw new Error('DATABASE_URL is not set. Copy .env.example to .env in the repository root.');
    }
    return new URL(value);
  }
  
  export function testDatabaseName(): string {
    return `${baseUrl().pathname.slice(1)}_test`;
  }
  
  export function testDatabaseUrl(): string {
    const url = baseUrl();
    url.pathname = `/${testDatabaseName()}`;
    return url.toString();
  }
  
  // A connection to the built-in "postgres" database, used only to create the test database.
  export function adminDatabaseUrl(): string {
    const url = baseUrl();
    url.pathname = '/postgres';
    return url.toString();
  }