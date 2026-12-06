# Personal CRM

A self-hosted contact directory built with React, Vite, Go, and SQLite. It runs on a single-node K3s cluster on my homelab. The CRM gives the homelab a real workload for studying how a request reaches a pod, where data survives a restart, and how to recover it from backup.

Create, edit, and delete contacts, search by name, email, company, or notes, and see who is due for follow-up. Each contact requires a name, email, and company. Notes, last outreach date, and follow-up date are optional.

## Run locally with Docker

From the repository root, use the multi-stage Dockerfile to build the frontend and backend into one image:

```sh
docker build -t personal-crm:local .
docker volume create personal-crm-data
docker run -d --name personal-crm \
  -p 127.0.0.1:18080:8080 \
  -v personal-crm-data:/app/data \
  personal-crm:local
```

Open [the local CRM](http://127.0.0.1:18080), create a contact, and refresh the page. To check the API and see its request logs:

```sh
curl -fsS http://127.0.0.1:18080/readyz
curl -fsS http://127.0.0.1:18080/api/contacts
docker logs --tail 10 personal-crm
```


## How it works

The browser requests the contact list from `GET /api/contacts`. Go reads the rows from SQLite and returns JSON. React searches the loaded list and filters contacts by follow-up date. In the packaged image, Go also serves the built frontend, so the browser uses one origin for the page and the API.

SQLite keeps a small, single-replica deployment manageable. The application opens a local database file and limits its connection pool to one connection. There is no database service to provision. In K3s, persistence depends on mounting the volume at the path where the process writes that file.

| Setting | Local development default | Packaged image |
| --- | --- | --- |
| `CRM_ADDR` | `127.0.0.1:8080` | `:8080` |
| `CRM_DB_PATH` | `data/contacts.db` | `/app/data/contacts.db` |
| `CRM_STATIC_DIR` | Unset (Vite serves the UI) | `/app/public` |

| HTTP endpoint | Purpose |
| --- | --- |
| `GET /livez` | Confirm the HTTP process responds |
| `GET /readyz` | Query the contacts table with a one-second timeout |
| `GET /api/contacts` | List contacts |
| `POST /api/contacts` | Create a contact |
| `PUT /api/contacts/{id}` | Update a contact |
| `DELETE /api/contacts/{id}` | Delete a contact |

## Homelab deployment

Tailnet clients resolve a URL through private DNS. HTTP requests cross Tailscale to the shared HAProxy ingress, which routes the hostname to the CRM's ClusterIP Service on port 80. The Service forwards requests to the CRM pod on port 8080. Access is managed at the network layer. The app itself has no sign-in.

The Deployment runs in the `crm` namespace. The `crm-data` persistent volume claim uses K3s local-path storage and mounts at `/app/data`. The image runs as UID and GID 10001, which need write access to the mounted directory. The cluster configuration is managed on the homelab server. The repository contains the application source and Dockerfiles.

## Reliability exercises

| Exercise | Result from the homelab |
| --- | --- |
| Scheduling | A disposable pod requesting `100Gi` stayed pending on the 8 GB node. Its scheduling event identified insufficient memory before the container started. |
| Connectivity | From the node, the pod returned HTTP 200 on port 8080. Port 8081 on the same pod IP failed at connection time. |
| SQLite recovery | Created a live snapshot with SQLite’s `.backup`, checked its integrity, and served the restored contacts from a separate CRM instance. This exercised same-host recovery. Host-loss recovery requires an off-host copy. K3s datastore backups are a separate operation. |
| Resource use | During a short contact-list workload, sampled pod CPU went from 1 to 5 to 1 millicore across idle, load, and cooldown. Memory went from 5 to 6 to 6 MiB. These are observations from one run. |

The Go service writes structured JSON request logs with route, method, HTTP status, and duration in microseconds. The lab used these logs and Kubernetes Metrics Server for the CRM exercises. Prometheus monitors a separate counter app. Dashboard and alerting work is deferred to a future Wealthfolio deployment. The next CRM milestone is to document a reusable onboarding pattern and try it with the counter app.
 s