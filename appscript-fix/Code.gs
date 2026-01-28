// STATUS_WEBAPP - Code.gs (FIXED VERSION)
// SEPARATE Apps Script for Status Dashboard
// Handles task listing, status updates, document uploads

const MASTER_SHEET_ID = '1l6VcjLG7wFgl-qJLMsaxgQJ5Yt2-C9XQCXTvjEYd72I';
const PROOF_FOLDER_ID = '1yJxNHt3_IcodY0iS6VneOP7jrgCjNidl'; // Your Drive folder

/**
 * MAIN doGet FUNCTION - Status Dashboard
 */
function doGet(e) {
  const template = HtmlService.createTemplateFromFile('statusDashboard');
  template.mobileParam = e.parameter.mobile || '';
  
  return template
    .evaluate()
    .setTitle('Task Status Dashboard')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// ==================== AUTHENTICATION ====================

/**
 * Verify user by mobile number
 */
function verifyUserByMobile(mobile) {
  try {
    const ss = SpreadsheetApp.openById(MASTER_SHEET_ID);
    const whatsappSheet = ss.getSheetByName('Whatsapp');
    
    if (!whatsappSheet) {
      Logger.log('ERROR: Whatsapp sheet not found');
      return { found: false, error: 'Whatsapp sheet not found' };
    }
    
    const data = whatsappSheet.getDataRange().getValues();
    const cleanMobile = String(mobile).replace(/[\s\-+]/g, '');
    
    Logger.log('Looking for mobile: ' + cleanMobile);
    
    for (let i = 1; i < data.length; i++) {
      const name = String(data[i][0] || '').trim();
      const whatsappId = String(data[i][1] || '').trim();
      
      if (!whatsappId) continue;
      
      const phoneInId = whatsappId.replace(/[@a-z.us]/g, '');
      
      if (phoneInId.includes(cleanMobile) || cleanMobile.includes(phoneInId)) {
        Logger.log('Found user: ' + name + ' with WhatsApp ID: ' + whatsappId);
        return {
          found: true,
          mobile: mobile,
          name: name,
          whatsappId: whatsappId
        };
      }
    }
    
    Logger.log('Mobile number not found');
    return { found: false };
  } catch (e) {
    Logger.log('Error in verifyUserByMobile: ' + e.message);
    return { found: false, error: e.message };
  }
}

// ==================== TASK MANAGEMENT ====================

/**
 * Get ALL tasks from FrequencyTasks sheet
 * Filter by user name in Column C
 * 
 * FIXED VERSION - with better debugging and flexible name matching
 */
function getUserTasks(mobile) {
  try {
    const ss = SpreadsheetApp.openById(MASTER_SHEET_ID);
    const taskSheet = ss.getSheetByName('FrequencyTasks');
    const whatsappSheet = ss.getSheetByName('Whatsapp');
    
    if (!taskSheet) {
      Logger.log('ERROR: FrequencyTasks sheet not found');
      return [];
    }
    
    if (!whatsappSheet) {
      Logger.log('ERROR: Whatsapp sheet not found');
      return [];
    }
    
    // Find user name from mobile
    const whatsappData = whatsappSheet.getDataRange().getValues();
    let userName = '';
    
    const cleanMobile = String(mobile).replace(/[\s\-+]/g, '');
    
    Logger.log('getUserTasks - Looking for mobile: ' + cleanMobile);
    
    // Log Whatsapp sheet headers for debugging
    Logger.log('Whatsapp sheet headers: ' + JSON.stringify(whatsappData[0]));
    
    for (let i = 1; i < whatsappData.length; i++) {
      const name = String(whatsappData[i][0] || '').trim();
      const whatsappId = String(whatsappData[i][1] || '').trim();
      
      if (!whatsappId) continue;
      
      const phoneInId = whatsappId.replace(/[@a-z.us]/g, '');
      
      Logger.log('Checking row ' + i + ': name=' + name + ', phoneInId=' + phoneInId);
      
      if (phoneInId.includes(cleanMobile) || cleanMobile.includes(phoneInId)) {
        userName = name;
        Logger.log('FOUND userName: "' + userName + '"');
        break;
      }
    }
    
    if (!userName) {
      Logger.log('ERROR: User name not found for mobile: ' + cleanMobile);
      return [];
    }
    
    // Get all tasks from FrequencyTasks sheet
    const tasks = taskSheet.getDataRange().getValues();
    const userTasks = [];
    
    // Log FrequencyTasks sheet headers for debugging
    Logger.log('FrequencyTasks sheet headers: ' + JSON.stringify(tasks[0]));
    Logger.log('Total rows in FrequencyTasks: ' + tasks.length);
    
    // Normalize the userName for comparison (lowercase, trimmed)
    const normalizedUserName = userName.toLowerCase().trim();
    
    for (let i = 1; i < tasks.length; i++) {
      const row = tasks[i];
      
      // Column C (index 2) = Assign to (the person assigned)
      const assignedTo = String(row[2] || '').trim();
      const normalizedAssignedTo = assignedTo.toLowerCase().trim();
      
      // Debug logging for first few rows
      if (i <= 5) {
        Logger.log('Row ' + i + ': assignedTo="' + assignedTo + '" | Looking for="' + userName + '"');
      }
      
      // FIX: Use flexible matching - check if names match (case-insensitive)
      // Also check for partial matches in case of extra characters
      const isMatch = normalizedAssignedTo === normalizedUserName || 
                      normalizedAssignedTo.includes(normalizedUserName) ||
                      normalizedUserName.includes(normalizedAssignedTo);
      
      if (isMatch && assignedTo.length > 0) {
        Logger.log('MATCH FOUND at row ' + (i+1) + ': "' + assignedTo + '"');
        
        // Column mapping for FrequencyTasks sheet
        // Based on your spreadsheet image:
        // A (0) = Task Id
        // B (1) = To send in (User/Group)
        // C (2) = Assign to
        // D (3) = Department
        // E (4) = ... (check your sheet)
        // ...
        // M (12) = Status (Active/Inactive)
        
        const taskId = row[0];        // Column A - Task ID
        const whereToSend = row[1];   // Column B - To send in (User/Group)
        const description = row[4];   // Column E - Description (verify this in your sheet)
        const dateTime = row[5];      // Column F - DateTime
        const frequency = row[6];     // Column G - Frequency
        const priority = row[7];      // Column H - Priority
        const department = row[3];    // Column D - Department
        const statusCol = row[12];    // Column M - Status (Active/Inactive)
        const docLinkCol = row[13];   // Column N - Document link (if exists)
        const statusDoneCol = row[14];// Column O - Done/Not Done status
        const reasonCol = row[15];    // Column P - Reason if not done
        
        // FIX: Only include tasks with "Active" status
        const taskStatus = String(statusCol || '').toLowerCase().trim();
        if (taskStatus !== 'active') {
          Logger.log('Skipping row ' + (i+1) + ' - Status is "' + statusCol + '" (not Active)');
          continue;
        }
        
        // FIX: Also skip already completed tasks (if doneStatus is "Done")
        const doneStatus = String(statusDoneCol || '').trim();
        if (doneStatus.toLowerCase() === 'done') {
          Logger.log('Skipping row ' + (i+1) + ' - Task already marked Done');
          continue;
        }
        
        userTasks.push({
          taskId: taskId,
          whereToSend: whereToSend,
          name: assignedTo,
          department: department,
          description: description || 'No description',
          dateTime: dateTime,
          frequency: frequency || 'Once',
          priority: priority || 'Medium',
          status: statusCol,
          documentLink: docLinkCol || '',
          doneStatus: doneStatus || 'Not Done',
          reason: reasonCol || '',
          rowNumber: i + 1
        });
        
        Logger.log('Task added: ' + taskId);
      }
    }
    
    Logger.log('Total tasks found for user "' + userName + '": ' + userTasks.length);
    return userTasks;
  } catch (e) {
    Logger.log('ERROR in getUserTasks: ' + e.message);
    Logger.log('Stack: ' + e.stack);
    return [];
  }
}

/**
 * DEBUG FUNCTION - Call this to test and see logs
 * Run this function in Apps Script editor to debug
 */
function debugGetUserTasks() {
  const testMobile = '919878878535'; // Replace with actual test mobile
  const result = getUserTasks(testMobile);
  Logger.log('DEBUG RESULT: ' + JSON.stringify(result, null, 2));
  return result;
}

/**
 * DEBUG FUNCTION - Check sheet structure
 */
function debugSheetStructure() {
  const ss = SpreadsheetApp.openById(MASTER_SHEET_ID);
  
  // Check FrequencyTasks sheet
  const taskSheet = ss.getSheetByName('FrequencyTasks');
  if (taskSheet) {
    const headers = taskSheet.getRange(1, 1, 1, taskSheet.getLastColumn()).getValues()[0];
    Logger.log('FrequencyTasks Headers:');
    headers.forEach((h, i) => {
      Logger.log('  Column ' + String.fromCharCode(65 + i) + ' (' + i + '): ' + h);
    });
    
    // Show first 3 data rows
    const sampleData = taskSheet.getRange(2, 1, 3, taskSheet.getLastColumn()).getValues();
    Logger.log('Sample data rows:');
    sampleData.forEach((row, i) => {
      Logger.log('  Row ' + (i + 2) + ': ' + JSON.stringify(row.slice(0, 8)));
    });
  }
  
  // Check Whatsapp sheet
  const whatsappSheet = ss.getSheetByName('Whatsapp');
  if (whatsappSheet) {
    const headers = whatsappSheet.getRange(1, 1, 1, whatsappSheet.getLastColumn()).getValues()[0];
    Logger.log('Whatsapp Headers:');
    headers.forEach((h, i) => {
      Logger.log('  Column ' + String.fromCharCode(65 + i) + ' (' + i + '): ' + h);
    });
  }
}

/**
 * Get single task details
 */
function getTaskDetails(taskId) {
  try {
    const ss = SpreadsheetApp.openById(MASTER_SHEET_ID);
    const taskSheet = ss.getSheetByName('FrequencyTasks');
    
    const data = taskSheet.getDataRange().getValues();
    
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(taskId)) {
        return {
          taskId: data[i][0],
          name: data[i][2],
          description: data[i][4] || 'No description',
          dateTime: data[i][5],
          frequency: data[i][6],
          priority: data[i][7],
          department: data[i][3],
          status: data[i][12],
          documentLink: data[i][13],
          doneStatus: data[i][14],
          reason: data[i][15],
          rowNumber: i + 1
        };
      }
    }
    
    return null;
  } catch (e) {
    Logger.log('Error in getTaskDetails: ' + e.message);
    return null;
  }
}

// ==================== TASK STATUS UPDATE ====================

/**
 * Update task status
 * Handles: Done/Not Done, Document upload, Reason
 * Updates Columns: N (Document), O (Done/Not Done), P (Reason)
 */
function updateTaskStatus(taskId, doneStatus, fileData, fileName, fileType, remarks, mobile) {
  try {
    const ss = SpreadsheetApp.openById(MASTER_SHEET_ID);
    const taskSheet = ss.getSheetByName('FrequencyTasks');
    const updateSheet = ss.getSheetByName('Update');
    
    // Find task row
    let taskRow = null;
    const data = taskSheet.getDataRange().getValues();
    
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(taskId)) {
        taskRow = i + 1;
        break;
      }
    }
    
    if (!taskRow) {
      return { success: false, message: 'Task not found' };
    }

    let documentUrl = '';

    // ===== HANDLE DOCUMENT UPLOAD =====
    if (fileData && fileName && fileType) {
      try {
        const fileBlob = Utilities.newBlob(
          Utilities.base64Decode(fileData), 
          fileType, 
          fileName
        );
        
        const driveFolder = DriveApp.getFolderById(PROOF_FOLDER_ID);
        const savedFile = driveFolder.createFile(fileBlob);
        savedFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        documentUrl = savedFile.getUrl();
        
        Logger.log('File saved: ' + fileName);
      } catch (fileError) {
        Logger.log('Warning: File upload failed: ' + fileError.message);
      }
    }

    // ===== UPDATE SPREADSHEET =====
    
    // Column N (14) - Document Link
    if (documentUrl) {
      taskSheet.getRange(taskRow, 14).setValue(documentUrl);
    }
    
    // Column O (15) - Done/Not Done Status
    taskSheet.getRange(taskRow, 15).setValue(doneStatus);
    
    // Column P (16) - Reason (for Not Done)
    if (doneStatus === 'Not Done' && remarks) {
      taskSheet.getRange(taskRow, 16).setValue(remarks);
    } else if (doneStatus === 'Done') {
      taskSheet.getRange(taskRow, 16).setValue('');
    }

    // ===== LOG TO UPDATE SHEET =====
    if (updateSheet) {
      const now = new Date();
      const timestamp = Utilities.formatDate(now, Session.getScriptTimeZone(), "dd-MMM-yyyy HH:mm:ss");
      const triggerId = Utilities.getUuid();
      
      const logMessage = doneStatus === 'Done' 
        ? 'Task completed by ' + mobile
        : 'Task marked not done by ' + mobile + ': ' + remarks;
      
      updateSheet.appendRow([
        timestamp,
        triggerId,
        taskId,
        data[taskRow - 1][2],
        'Status update - ' + doneStatus,
        doneStatus.toUpperCase(),
        logMessage,
        documentUrl ? 'Document attached' : 'No document',
        '',
        'status_' + doneStatus.toLowerCase(),
        remarks || ''
      ]);
    }

    Logger.log('Task ' + taskId + ' updated: ' + doneStatus);

    return { 
      success: true, 
      message: 'Task marked as ' + doneStatus,
      documentUrl: documentUrl
    };
  } catch (e) {
    Logger.log('Error in updateTaskStatus: ' + e.message);
    return { success: false, message: 'Error: ' + e.message };
  }
}

/**
 * Format date for display
 */
function formatDateDisplay(dateString) {
  if (!dateString) return 'N/A';
  try {
    const date = new Date(dateString);
    return Utilities.formatDate(date, Session.getScriptTimeZone(), "dd-MMM-yyyy HH:mm");
  } catch (e) {
    return dateString;
  }
}
