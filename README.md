# File Uploader App

Upload images to Cloudinary and documents to Cloudinary (raw), then view them in the web UI.

## Local Setup

1. Create a `.env` or `public/cloudinary.env` file with:

```
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
CLOUDINARY_FOLDER=uploads
PORT=3000
```

2. Install and run:

```
npm install
npm run dev
```

Open http://localhost:3000

## Netlify Deployment

- Publish directory: `public`
- Functions directory: `netlify/functions`
- Redirects are configured in `netlify.toml` to map `/api/*` to the corresponding functions.

### Environment variables (set in Netlify Site → Settings → Environment variables):
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `CLOUDINARY_FOLDER` (e.g. `uploads`)

### Uploading on Netlify

For Netlify Functions, the `upload` function accepts base64 fields:
- `imageBase64`: a data URL or base64 string for images
- `documentBase64`: a data URL or base64 string for documents (stored as Cloudinary raw)

Alternatively, you can keep using the local Express server for multipart form uploads.


