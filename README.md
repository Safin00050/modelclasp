# Modelclasp

Modelclasp builds a signed provenance record for any public AI model on Hugging Face. It reads the live repository, pins the exact Git commit, lists every file in the release, and seals the result into a dossier that anyone can check later. When Primus credentials are configured, the Hugging Face response is attested with Primus zkTLS, so the record carries a signature from the Primus attestor.

Live application: https://modelclasp.vercel.app

## Why It Exists

Teams that ship, fine tune, or audit AI models often need to show which release they actually used, who published it, which license applies, and whether the weights are openly downloadable. Screenshots and copied model cards can be edited, and a model repository can change after the fact. Modelclasp captures the live state of a repository at one moment, ties it to a commit SHA, and produces a tamper evident dossier.

## Workbench Tools

1. AI Bill of Materials and Weight Tree
Enter any public Hugging Face model ID, such as DeepSeek R1, to load its commit SHA, license, access status, library, task, downloads, and likes. The file tree lists every file at that commit, grouped into weights, configs, docs, and other files, with sizes and a composition bar. You can filter the tree, download the bill of materials as a JSON document, and seal it into a signed dossier.

2. Head to Head Model Battle
Pick two models and compare them side by side on downloads, likes, license, access, weight format, shard count, and repository size. The verdict explains the license and access differences in plain language. The comparison can be sealed into one dual model dossier that holds a Primus attestation for each model.

3. Embeddable Provenance Badge Studio
Create a small trust badge for a GitHub README, model card, or website. Choose the style and details, preview the badge, and copy the Markdown, HTML, or SVG snippet. The badge links back to the verification flow.

## Primus zkTLS Integration

1. The server requests the public Hugging Face model API at https://huggingface.co/api/models/owner/repo through Primus zkTLS in ProxyTLS mode.
2. Primus returns an attestation signed by the Primus attestor, and Modelclasp checks that signature before saving the dossier.
3. Each dossier is also hashed with SHA 256 and signed locally, and it gets a shareable page at /r/ followed by its ID.
4. The Verify Dossier page checks the digest, the local signature, and the Primus attestation. Changing even one character in the payload makes verification fail.
5. Without Primus credentials the app runs in Preview Mode and labels its dossiers clearly. With credentials the top badge shows Live on Primus.

## Running Locally

1. Install dependencies with npm install.
2. Add your Primus App ID and Primus App Secret to the server environment to enable live Primus attestations, and set a signing secret for dossier signatures.
3. Build the app with npm run build.
4. Start it with npm run start and open http://localhost:3000.

## Primus Labs Ecosystem

Built with Primus zkTLS by Primus Labs.

Medium: https://medium.com/@primuslabs
Discord: https://discord.gg/AYGSqCkZTz
X: https://x.com/primuslabs
