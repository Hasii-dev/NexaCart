import pg from "pg";

const { Client } = pg;

/**
 * Create a pool-like, request-scoped database adapter for Cloudflare Workers.
 * The connection string can be supplied as a function so Worker bindings are
 * read only when the first query or transaction starts.
 */
export function createWorkerDatabase(connectionStringProvider, ClientClass = Client) {
  if (typeof connectionStringProvider !== "function") {
    throw new TypeError("A Worker database connection string provider is required.");
  }

  let clientPromise = null;
  let transactionLeaseActive = false;

  async function getClient() {
    if (!clientPromise) {
      const connectionString = connectionStringProvider();
      if (typeof connectionString !== "string" || !connectionString.trim()) {
        throw new Error("The Worker database connection string is not configured.");
      }

      const client = new ClientClass({ connectionString });
      let openingPromise;
      openingPromise = client.connect()
        .then(() => client)
        .catch((error) => {
          if (clientPromise === openingPromise) clientPromise = null;
          throw error;
        });
      clientPromise = openingPromise;
    }

    return clientPromise;
  }

  return {
    async query(...args) {
      if (transactionLeaseActive) {
        throw new Error("A Worker database transaction is active; run queries through its transaction client.");
      }

      const client = await getClient();
      return client.query(...args);
    },

    async connect() {
      if (transactionLeaseActive) {
        throw new Error("A Worker database transaction client is already checked out for this request.");
      }

      transactionLeaseActive = true;

      let client;
      try {
        client = await getClient();
      } catch (error) {
        transactionLeaseActive = false;
        throw error;
      }

      let released = false;

      return {
        query(...args) {
          if (released) {
            throw new Error("This Worker database transaction client has already been released.");
          }
          return client.query(...args);
        },

        release() {
          if (released) return;
          released = true;
          transactionLeaseActive = false;
          // Hyperdrive cleans up the Worker-side connection when the request
          // ends. Do not call client.end() here; this is only a logical lease.
        },
      };
    },
  };
}
