# Set up a Barkpark for BarkOS

These scripts turn an empty machine into a [Barkpark](https://github.com/FRIKKern/barkpark) server for `npm run trial`. It comes with the fictional content and two accounts, Nora and Mateo.

**Status:** on 27 December 2026 the three scripts in step 1 ran without errors on an empty rented machine. `npm run trial` from an earlier BarkOS, started on that same machine, served a page that pointed at the new server. Requests sent directly to the server, without a browser, showed that:

- Nora can sign in from the address BarkOS has, and a page at another address is refused.
- Once signed in, she gets all 14 markets.
- After she signs out, her key no longer works.

**Not tried yet:** opening the desk in a browser against a server set up this way, giving it an end with `UNTIL`, and steps 2 and 3 from another machine. The storage tests ran on 26 December, against a server set up with earlier versions of these scripts.

Just want to see BarkOS? `npm start` needs none of this.

**You need** a dedicated machine with Ubuntu 24.04, about 8 GB of memory, 15 GB of free disk space and SSH access. Its firewall must allow SSH and nothing else. `setup.sh` checks all this first, and stops if something is missing.

## Set it up

1. **On the server,** in a copy of this folder:

   ```sh
   sudo sh setup.sh && sudo sh seed.sh && sudo sh enforce.sh
   ```

   The first run compiles everything and can be silent for a long time. Each script can safely be run again.

2. **On your own machine,** copy Nora’s password. Replace `<machine>` with your server’s address:

   ```sh
   (umask 077; ssh <machine> 'sudo cat /srv/barkos/secret/nora.password' > nora.password)
   ```

3. **Open a tunnel** to the server, and leave it running:

   ```sh
   ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:18400:127.0.0.1:18400 <machine>
   ```

4. **In another terminal,** in the root of this repository:

   ```sh
   npm run trial
   ```

   Open http://127.0.0.1:18960 and sign in as `nora@kelvin.example`. Mateo is `mateo@kelvin.example`, with his password in `mateo.password` in the same folder on the server.

The ports belong together: change one, and the others stop working.

## If you lend the server

There is no end date by default. If you lend the sample desk for a while, you can choose when sign-in ends. Give the time when BarkOS is started in step 4. For example:

```sh
UNTIL=2030-01-01T12:00:00+01:00 npm run trial
```

Use a date and time with a UTC offset or `Z`. BarkOS shows the time as you wrote it, with its offset.

- **It only covers the BarkOS you start.** BarkOS can only be opened on the machine it runs on. Anyone who starts their own must use the same `UNTIL`: without it, theirs has no end and says nothing about one.
- **From that instant nobody can sign in through it,** and whoever loads the page again is out.
- **Desks that are already open stay open,** and can go on saving.
- **The server doesn’t know about the end.** Who can reach it, and for how long, is up to you. To close it for everybody, stop it with `down.sh`, as below.
- **BarkOS deletes nothing, and tells people only that sign-in ends.** If you will delete what they have saved, tell them so yourself, and when.

## Take it down

```sh
sudo sh down.sh           # stops it and keeps the data
sudo sh down.sh --wipe    # also deletes all data and passwords
```

The API calls BarkOS makes, and what testing showed: [docs/BARKPARK.md](../../docs/BARKPARK.md).
