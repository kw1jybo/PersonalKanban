# Running it at home

This runs PersonalKanban on a machine in your home, for you to use from your own devices. It is not meant to be
put on the public internet.

## What you need

- A machine that is on when you want the board, with Docker and Compose: Docker Desktop on Windows or macOS, or
  Docker Engine on Linux.
- Git, to fetch the code and later updates.

Node and pnpm are not needed on it; they are inside the image. Run every command below in the project folder.

## Start it

```sh
git clone https://github.com/kw1jybo/PersonalKanban.git
cd PersonalKanban
docker compose up --detach --build --wait
```

Then create your account:

```sh
docker compose exec app npm run set-password
```

It also prints that `../../.env` was not found. That is expected: the image has no `.env` file.

Open http://localhost:8080 on that machine. From another device, use the machine's name or address in place of
`localhost`. If Windows blocks other devices, allow incoming connections on port 8080 for private networks in
Windows Defender Firewall.

## Keeping it running

The app restarts by itself with Docker. On Windows and macOS, turn on the Docker Desktop setting that starts it
when you sign in. The board is only reachable while the machine is awake and Docker is running.

## Encryption, and using it away from home

On its own the app speaks plain HTTP, so your password and session cookie cross your network unencrypted.
[Tailscale](https://tailscale.com) is one way to fix that and to reach the board from outside. Install it on the
server and on each device, signed in to the same account.

**Simplest:** open `http://<server's Tailscale name>:8080`. Tailscale encrypts the traffic between your devices.
The address on your home network still works, still unencrypted.

**With HTTPS**, so the browser knows the connection is secure:

1. In the Tailscale admin console, on the DNS page, turn on MagicDNS and HTTPS certificates. Certificates are
   recorded in a public log, so your machine and tailnet names become public. Do not use a name you want private.
2. On the server, run `tailscale serve --bg localhost:8080`.
3. In the project folder, add this line to a file named `.env`, then run `docker compose up --detach`:

   ```sh
   TRUST_PROXY=true
   ```

4. Open `https://<machine name>.<tailnet name>.ts.net`.

While `TRUST_PROXY` is true, a device that reaches the port directly can fake its address and so get round the sign-in
pause. To allow only this route, and close port 8080 to your home network, change the port line in `compose.yaml` to
`'127.0.0.1:8080:3000'`.

Use `tailscale serve`, which is private to your devices, and not Tailscale Funnel, which publishes to the whole
internet. `tailscale serve reset` turns it off.

## Back up

```sh
docker compose exec app npm run backup
docker compose cp app:/data/backups/. ./backups
```

The first makes a copy inside Docker, and is safe while the app is in use. The second brings the copies out to a
`backups` folder. Keep them on another drive or machine too, and keep them private: they hold your board, your
password's hash and your sign-ins. Old copies are not removed for you.

## Restore

This replaces the whole board, and the account, with what is in the backup. Use a file name from your `backups`
folder in the middle command:

```sh
docker compose stop
docker compose run --rm --volume ./backups:/restore:ro app sh -c "cp /restore/kanban-DATE.db /data/kanban.db && rm -f /data/kanban.db-journal"
docker compose start
```

Use these commands rather than `docker compose cp`, which can leave a file the app is not allowed to write.

## Bring over a board from `pnpm dev`

On the machine where you developed, `pnpm backup` puts a copy of `dev.db` in the `backups` folder. Copy it to the
`backups` folder on the server if that is another machine, start the app there once, and restore it as above.

## Update

Back up first. Then:

```sh
git pull
docker compose up --detach --build --wait
```

The board stays: it is on a Docker volume, not in the image. The server updates the database's tables itself
when it starts.

## When something is wrong

| What you see                | What to do                                                               |
| --------------------------- | ------------------------------------------------------------------------ |
| The page does not load      | `docker compose ps` shows whether it is running; `docker compose logs`   |
| Port 8080 is already in use | Change the first number in the port line of `compose.yaml`               |
| You forgot your password    | `docker compose exec app npm run set-password`, which signs everyone out |
| Sign-in is paused           | Five wrong passwords from one address pause it for a minute; wait        |

`docker compose down` removes the container and keeps the board. `docker compose down --volumes` **deletes the
board**.

## Other hardware

A Raspberry Pi or a NAS with a 64-bit ARM processor should work with the same commands, because the image is
built on the machine itself. This has not been tried.
