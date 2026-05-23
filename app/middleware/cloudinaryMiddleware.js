const multer = require("multer");
const cloudinary = require("../config/cloudinary");
const { CloudinaryStorage } = require("multer-storage-cloudinary");

const FILE_TYPE = ["jpg", "jpeg", "webp", "gif", "avif", "png"];

const cloudinaryStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: process.env.CLOUD_FOLDER,
    allowed_formats: FILE_TYPE,
    public_id: (req, file) => {
      let name = file.originalname.split(".")[0];
      const uniqueName =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "-")
          .replace(/-+/g, "-") +
        "-" +
        Date.now();
      return uniqueName;
    },
  },
});

const fileFilter = (req, file, cb) => {
  const allowedMime = [
    "image/jpg",
    "image/jpeg",
    "image/webp",
    "image/gif",
    "image/avif",
    "image/png",
  ];

  if (allowedMime.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Your format is not allowed"), false);
  }
};

const uploadFile = multer({
  storage: cloudinaryStorage,
  fileFilter,
  limits: 5 * 1024 * 1024,
});

module.exports = uploadFile;
