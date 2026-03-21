/**
 * Google Apps Script - Speed Test WhatsApp Notifier
 *
 * Setup Instructions:
 * 1. Open your Google Sheet
 * 2. Go to Extensions > Apps Script
 * 3. Paste this entire script
 * 4. Update WHATSAPP_API_URL and PHONE_NUMBER below
 * 5. Set up the trigger:
 *    - Click the clock icon (Triggers) in the left sidebar
 *    - Click "+ Add Trigger"
 *    - Choose function: onFormSubmit
 *    - Event source: From spreadsheet
 *    - Event type: On form submit
 *    - Click Save
 * 6. Authorize the script when prompted
 */

// ==================== CONFIGURATION ====================
var CONFIG = {
  WHATSAPP_API_URL: "https://googlesheet.tailf1d455.ts.net/send",
  PHONE_NUMBER: "ENTER_YOUR_PHONE_NUMBER_HERE", // e.g. "919876543210"
  SHEET_NAME: "Form Responses 1"
};

// ==================== MAIN TRIGGER ====================

/**
 * Trigger function that runs when a new form response is submitted.
 * Reads the last row of data and sends a WhatsApp message.
 */
function onFormSubmit(e) {
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_NAME);
    if (!sheet) {
      Logger.log("Sheet '" + CONFIG.SHEET_NAME + "' not found.");
      return;
    }

    var lastRow = sheet.getLastRow();
    var data = sheet.getRange(lastRow, 1, 1, sheet.getLastColumn()).getValues()[0];

    // Column mapping based on the sheet structure:
    // A: Timestamp, B: ISP Name, C: Download Speed (Mbps),
    // D: Upload Speed (Mbps), E: Ping / Latency, F: Speed Test Screenshot Upload
    var timestamp = data[0];
    var ispName = data[1];
    var downloadSpeed = data[2];
    var uploadSpeed = data[3];
    var pingLatency = data[4];
    var screenshotUrl = data[5];

    // Format timestamp
    var formattedTimestamp = formatTimestamp(timestamp);

    // Build the WhatsApp message
    var message = buildMessage(formattedTimestamp, ispName, downloadSpeed, uploadSpeed, pingLatency);

    // Extract direct image URL from Google Drive link
    var imageUrl = convertDriveLink(screenshotUrl);

    // Send WhatsApp message with image
    sendWhatsAppMessage(message, imageUrl);

    Logger.log("WhatsApp notification sent for row " + lastRow);
  } catch (error) {
    Logger.log("Error in onFormSubmit: " + error.toString());
  }
}

// ==================== MESSAGE BUILDER ====================

/**
 * Builds a formatted WhatsApp message from speed test data.
 */
function buildMessage(timestamp, isp, download, upload, ping) {
  var message = "*Speed Test Report*\n\n"
    + "Timestamp: " + timestamp + "\n"
    + "ISP: " + isp + "\n"
    + "Download Speed: " + download + " Mbps\n"
    + "Upload Speed: " + upload + " Mbps\n"
    + "Ping / Latency: " + ping + " ms";
  return message;
}

// ==================== WHATSAPP API ====================

/**
 * Sends the message and image to WhatsApp via the custom API.
 */
function sendWhatsAppMessage(message, imageUrl) {
  var payload = {
    phone: CONFIG.PHONE_NUMBER,
    message: message
  };

  // Include image URL if available
  if (imageUrl) {
    payload.imageUrl = imageUrl;
  }

  var options = {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch(CONFIG.WHATSAPP_API_URL, options);
  var responseCode = response.getResponseCode();

  if (responseCode === 200) {
    Logger.log("WhatsApp message sent successfully.");
  } else {
    Logger.log("WhatsApp API error. Status: " + responseCode + ", Response: " + response.getContentText());
  }
}

// ==================== HELPERS ====================

/**
 * Formats a Date or string timestamp into a readable format.
 */
function formatTimestamp(timestamp) {
  if (timestamp instanceof Date) {
    return Utilities.formatDate(timestamp, Session.getScriptTimeZone(), "MM/dd/yyyy HH:mm:ss");
  }
  return String(timestamp);
}

/**
 * Converts a Google Drive sharing link to a direct download/view URL.
 * Input:  https://drive.google.com/open?id=1xxxxxxx
 * Output: https://drive.google.com/uc?export=view&id=1xxxxxxx
 */
function convertDriveLink(url) {
  if (!url) return null;
  url = String(url).trim();

  // Pattern: /open?id=FILE_ID
  var match = url.match(/[?&]id=([^&]+)/);
  if (match) {
    return "https://drive.google.com/uc?export=view&id=" + match[1];
  }

  // Pattern: /file/d/FILE_ID/
  match = url.match(/\/file\/d\/([^/]+)/);
  if (match) {
    return "https://drive.google.com/uc?export=view&id=" + match[1];
  }

  // Return original if no pattern matched
  return url;
}

// ==================== MANUAL TEST ====================

/**
 * Run this function manually from Apps Script editor to test
 * with the last row of data without waiting for a form submission.
 */
function testWithLastRow() {
  onFormSubmit(null);
}
