import express from 'express';
import path from 'path';
import multer from 'multer';
import cors from 'cors';
import fs from 'fs';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import cloudinary from 'cloudinary';

// Load env from .env in project root
dotenv.config();
// Always try loading from public/cloudinary.env (user-provided) with override
const publicEnvPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public', 'cloudinary.env');
if (fs.existsSync(publicEnvPath)) {
  dotenv.config({ path: publicEnvPath, override: true });
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Public folder for frontend
app.use(express.static(path.join(__dirname, 'public')));

// No persistent local uploads needed; use in-memory buffers for Cloudinary

// Configure Cloudinary
// Normalize folder (strip trailing slashes)
const normalizedFolder = (process.env.CLOUDINARY_FOLDER || 'uploads').replace(/\/+$/g, '');

cloudinary.v2.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

const isCloudinaryConfigured = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
);
if (!isCloudinaryConfigured) {
  console.warn('Cloudinary credentials are missing or invalid. Set them in public/cloudinary.env or .env');
}

// Multer memory storage: keep files in RAM, upload directly to Cloudinary
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

// Upload endpoint: accepts `image` (to Cloudinary) and `document` (to disk)
app.post('/api/upload', upload.fields([
  { name: 'image', maxCount: 1 },
  { name: 'document', maxCount: 1 }
]), async (req, res) => {
  try {
    const result = { image: null, document: null };

    // Handle image to Cloudinary
    if (req.files && req.files.image && req.files.image[0]) {
      if (!isCloudinaryConfigured) {
        return res.status(400).json({ success: false, error: 'Cloudinary is not configured for image uploads' });
      }
      const imageBuffer = req.files.image[0].buffer;
      const uploadRes = await new Promise((resolve, reject) => {
        const stream = cloudinary.v2.uploader.upload_stream({ folder: normalizedFolder, resource_type: 'image' }, (error, uploadResult) => {
          if (error) return reject(error);
          resolve(uploadResult);
        });
        stream.end(imageBuffer);
      });
      result.image = { url: uploadRes.secure_url, public_id: uploadRes.public_id };
    }

    // Handle document to local storage
    if (req.files && req.files.document && req.files.document[0]) {
      if (!isCloudinaryConfigured) {
        return res.status(400).json({ success: false, error: 'Cloudinary is not configured for document uploads' });
      }
      const docBuffer = req.files.document[0].buffer;
      const originalname = req.files.document[0].originalname;
      const uploadRes = await new Promise((resolve, reject) => {
        const stream = cloudinary.v2.uploader.upload_stream({ folder: normalizedFolder, resource_type: 'raw', filename_override: originalname, use_filename: true, unique_filename: true }, (error, uploadResult) => {
          if (error) return reject(error);
          resolve(uploadResult);
        });
        stream.end(docBuffer);
      });
      result.document = { url: uploadRes.secure_url, public_id: uploadRes.public_id, filename: uploadRes.original_filename + (uploadRes.format ? '.' + uploadRes.format : '') };
    }

    res.json({ success: true, data: result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Upload failed' });
  }
});

// List images from Cloudinary (by folder)
app.get('/api/images', async (req, res) => {
  try {
    if (!isCloudinaryConfigured) {
      return res.json({ success: true, data: [] });
    }
    const resources = await cloudinary.v2.search
      .expression(`folder:${normalizedFolder} AND resource_type:image`)
      .with_field('tags')
      .sort_by('created_at', 'desc')
      .max_results(50)
      .execute();

    const images = (resources.resources || []).map(r => ({
      url: r.secure_url,
      public_id: r.public_id,
      created_at: r.created_at
    }));
    res.json({ success: true, data: images });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Failed to list images' });
  }
});

// List documents from Cloudinary (resource_type raw)
app.get('/api/documents', async (req, res) => {
  try {
    if (!isCloudinaryConfigured) {
      return res.json({ success: true, data: [] });
    }
    const resources = await cloudinary.v2.search
      .expression(`folder:${normalizedFolder} AND resource_type:raw`)
      .sort_by('created_at', 'desc')
      .max_results(50)
      .execute();
    const docs = (resources.resources || []).map(r => ({
      filename: (r.original_filename || r.public_id.split('/').pop()) + (r.format ? '.' + r.format : ''),
      url: r.secure_url,
      public_id: r.public_id
    }));
    res.json({ success: true, data: docs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Failed to list documents' });
  }
});

// No local /uploads static route needed anymore

// Serve index.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});


