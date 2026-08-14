const to_file_response = (file) => ({
  fieldName: file.fieldname,
  originalName: file.originalname,
  storedName: file.filename,
  mimeType: file.mimetype,
  size: file.size,
  url: `/uploads/${file.filename}`,
});

export const upload_single = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: "Attach one file in the file field",
    });
  }

  res.status(201).json({
    success: true,
    message: "File uploaded successfully",
    data: to_file_response(req.file),
  });
};

export const upload_multiple = async (req, res) => {
  if (!req.files?.length) {
    return res.status(400).json({
      success: false,
      message: "Attach at least one file in the files field",
    });
  }

  res.status(201).json({
    success: true,
    message: `${req.files.length} files uploaded successfully`,
    data: req.files.map(to_file_response),
  });
};
