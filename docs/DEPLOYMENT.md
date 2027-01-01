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

Open http://localhost:8080 on that machine.

## Use it from another device

On the same network, open `http://<server address>:8080`. On Windows, `ipconfig` shows the address as "IPv4
Address" under your Wi-Fi or Ethernet adapter. `http://<computer name>:8080` may also work, and stays the same when
the address changes.

### If the page times out on a Windows server

Windows Firewall is the likely cause, because the rules Docker Desktop adds may cover only public networks. Run
these in PowerShell opened with **Run as administrator**.

1. Check that your home network is marked private:

   ```powershell
   Get-NetConnectionProfile
   ```

   If `NetworkCategory` says `Public`, change it, using the `InterfaceAlias` shown. Do this only on a network you
   trust:

   ```powershell
   Set-NetConnectionProfile -InterfaceAlias "Wi-Fi" -NetworkCategory Private
   ```

2. Let devices on your local network reach the board:

   ```powershell
   New-NetFirewallRule -DisplayName "PersonalKanban 8080" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8080 -Profile Private -RemoteAddress LocalSubnet
   ```

3. Optional: stop other devices on public networks from reaching anything Docker publishes on this machine. A
   Docker Desktop update may turn these rules back on.

   ```powershell
   Disable-NetFirewallRule -DisplayName "com.docker.backend.exe"
   ```

If it still times out, check that both devices are on the same network, and look at the firewall in any antivirus
software.

### Keep the address the same

Your router can reserve an address for the server, often called a "DHCP reservation" or "static lease". These show
the router's address (`IPv4DefaultGateway`) and the server's hardware address (`MacAddress`):

```powershell
Get-NetIPConfiguration
```

```powershell
Get-NetAdapter
```

Open the router's address in a browser, sign in, and add the reservation in its DHCP or LAN settings.

### After changing router or internet provider

- Windows may treat the new network as public, which blocks other devices. Do step 1 above again. The firewall
  rule itself does not need to be added again.
- The server's address will probably change. Find the new one with `ipconfig`, and update bookmarks. Browsers ask
  you to sign in again at a new address.
- Reserve the address again in the new router.
- If you use Tailscale (below), its names stay the same.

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
| Only other devices time out | See [Use it from another device](#use-it-from-another-device)            |
| Port 8080 is already in use | Change the first number in the port line of `compose.yaml`               |
| You forgot your password    | `docker compose exec app npm run set-password`, which signs everyone out |
| Sign-in is paused           | Five wrong passwords from one address pause it for a minute; wait        |

`docker compose down` removes the container and keeps the board. `docker compose down --volumes` **deletes the
board**.

## Other hardware

A Raspberry Pi or a NAS with a 64-bit ARM processor should work with the same commands, because the image is
built on the machine itself. This has not been tried.
