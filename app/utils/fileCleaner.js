const cloudinary = require("../config/cloudinary");

const imageCleaner = async (file) => {
  if (file?.filename) {
    try {
      await cloudinary.uploader.destroy(file.filename);
    } catch (error) {
      console.log(`Image Cleaner error:- ${error.message}`);
    }
  }
};

module.exports = imageCleaner;
