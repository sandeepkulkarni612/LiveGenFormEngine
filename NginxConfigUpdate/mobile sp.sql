-- USE [LiveGenFormEngineDB2]
-- GO
-- /****** Object:  StoredProcedure [dbo].[SP_MobileUsersOperations]    Script Date: 06/02/2026 10:09:06 AM ******/
-- SET ANSI_NULLS ON
-- GO
-- SET QUOTED_IDENTIFIER ON
-- GO

-- ALTER PROCEDURE [dbo].[SP_MobileUsersOperations]
-- (
--     @Action VARCHAR(128) = NULL,
--     @RecordId NVARCHAR(MAX) = NULL,
--     @FormCode NVARCHAR(MAX) = NULL,    
--     @FirstName NVARCHAR(MAX) =  NULL,
--     @LastName NVARCHAR(MAX) =  NULL,
--     @Email NVARCHAR(MAX) =  NULL,
--     @MobileNumber NVARCHAR(MAX) =  NULL,
--     @password NVARCHAR(MAX) =  NULL,
--     @PasswordHash NVARCHAR(MAX) =  NULL,
--     @PasswordSalt NVARCHAR(MAX) =  NULL,
--     @LoginWithOTP BIT = NULL,
--     @DeviceId NVARCHAR(MAX) = NULL,
--     @Platform NVARCHAR(MAX) = NULL,
--     @DeviceInfo NVARCHAR(MAX) = NULL,
--     @JobInformation NVARCHAR(MAX) = NULL,
--     @JobNote NVARCHAR(MAX) = NULL,
--     @JobAssignedUser NVARCHAR(MAX) = NULL,
--     @JobLink NVARCHAR(MAX) = NULL,
--     @JobSubmitionStartDate  NVARCHAR(MAX) = NULL,
--     @JobSubmitionEndDate  NVARCHAR(MAX) = NULL,
--     @LicenseKey NVARCHAR(MAX) = NULL,
--     @CreatedBy NVARCHAR(MAX) = NULL,
--     @UpdatedBy NVARCHAR(MAX) = NULL
 
-- )
-- AS
-- BEGIN
--     SET NOCOUNT ON;


--          --DECLARE @ClientName VARCHAR(512) = (Select  From Client Where ClientId = 1001);
--          DECLARE @ClientCode VARCHAR(512) = (Select ClientCode From Client Where ClientId = 1001);
--          DECLARE @FormName VARCHAR(512) = (Select FormName From FormCSS Where FormCode = @FormCode);
--          --DECLARE @FormCode VARCHAR(512) =''

--     -- CREATE
--    IF @Action = 'InsertNewMobileUser'
--     BEGIN
--         BEGIN TRY

--          IF NOT EXISTS(SELECT RecordId FROM MobileUsers WHERE Email = @Email  AND IsActive = 1)
--          BEGIN
    
--          --   DECLARE @LicenseKey VARCHAR(20);
--             DECLARE @Exists INT = 1;
    
--             -- Generate Unique License Key
--             WHILE @Exists = 1
--             BEGIN
--                 SELECT @LicenseKey = 
--                     CHAR(65 + ABS(CHECKSUM(NEWID())) % 26) +
--                     CHAR(65 + ABS(CHECKSUM(NEWID())) % 26) +
--                     CHAR(65 + ABS(CHECKSUM(NEWID())) % 26) +
--                     CHAR(65 + ABS(CHECKSUM(NEWID())) % 26) + '-' +
--                     CHAR(65 + ABS(CHECKSUM(NEWID())) % 26) +
--                     CHAR(65 + ABS(CHECKSUM(NEWID())) % 26) +
--                     CHAR(65 + ABS(CHECKSUM(NEWID())) % 26) +
--                     CHAR(65 + ABS(CHECKSUM(NEWID())) % 26) + '-' +
--                     CHAR(65 + ABS(CHECKSUM(NEWID())) % 26) +
--                     CHAR(65 + ABS(CHECKSUM(NEWID())) % 26) +
--                     CHAR(65 + ABS(CHECKSUM(NEWID())) % 26) +
--                     CHAR(65 + ABS(CHECKSUM(NEWID())) % 26) + '-' +
--                     CHAR(65 + ABS(CHECKSUM(NEWID())) % 26) +
--                     CHAR(65 + ABS(CHECKSUM(NEWID())) % 26) +
--                     CHAR(65 + ABS(CHECKSUM(NEWID())) % 26) +
--                     CHAR(65 + ABS(CHECKSUM(NEWID())) % 26);
    
--                 SELECT @Exists = COUNT(*)
--                 FROM MobileUsers
--                 WHERE LicenseCode = @LicenseKey;
--             END
    
--             -- Now key is unique – continue
--             DECLARE @ExpiryDate DATETIME = DATEADD(YEAR, 1, GETUTCDATE());
--             DECLARE @RegisterDate DATETIME = GETUTCDATE();
    
--             DECLARE @HtmlTemplate NVARCHAR(MAX) = N''
--             SET @HtmlTemplate =
--             N'<html>
--             <head>
--             <style>
--                 body { font-family: Arial; }
--                 .highlight { font-weight:bold; color:#e74c3c; }
--             </style>
--             </head>
--             <body>
--                 <p>Your Mobile App Password is:
--                   <span class="highlight">' + @Password + '</span></p>
--                 <p>Register License No:
--                   <span class="highlight">' + @LicenseKey + '</span></p>
--             </body>
--             </html>'
    
--             INSERT INTO MobileUsers
--             (
--                 ClientName, ClientCode, FormName, FormCode, CreatedBy, CreatedAt,
--                 ModifiedBy, ModifiedAt, IsActive, IsDeleted, FirstName, LastName,
--                 Email, UserActive, MobileNumber, PasswordHash, PasswordSalt,
--                 LoginWithOTP, DeviceId, [Platform], DeviceInfo, LicenseCode,
--                 LicenseRegisterDate, LicenseExpiryDate
--             )
--             VALUES
--             (
--                 NULL, @ClientCode, @FormName, @FormCode, @CreatedBy, GETUTCDATE(),
--                 NULL, NULL, '1', '0', @FirstName, @LastName, @Email, '0',
--                 @MobileNumber, @PasswordHash, @PasswordSalt, @LoginWithOTP,
--                 @DeviceId, @Platform, @DeviceInfo, @LicenseKey, @RegisterDate,
--                 @ExpiryDate
--             );
    
--             -- Get SMTP Sender
--             DECLARE @FromEmail NVARCHAR(MAX);
--             SELECT @FromEmail = SmtpSettings FROM Client WHERE Id = 1001;
    
--             DECLARE @EmailSender VARCHAR(MAX)
--             SET @EmailSender = JSON_VALUE(@FromEmail, '$.UserName')
    
--             -- Insert email job
--             INSERT INTO emailJobs
--             (
--                 FromEmail, RecipientEmail, Subject, EmailContent, Status,
--                 ScheduledTime, SentTime, RetryCount, RecordID, CreatedAt,
--                 FileAttachmentLink, EmailCC, EmailCCStatus, EmailBCC,
--                 EmailBCCStatus, FinalStatus, LastRunTime, EmailType,
--                 ClientCode, FormName, FormCode
--             )
--             VALUES
--             (
--                 @EmailSender, @Email, 'Your Mobile App Password',
--                 @HtmlTemplate, 'Pending', GETUTCDATE(), NULL, 1,
--                 NEWID(), GETUTCDATE(), NULL, NULL, NULL, NULL,
--                 NULL, NULL, GETUTCDATE(), 'Mobile App Password',
--                 @ClientCode, @FormName, @FormCode
--             );
    
--             SELECT 'Success' AS Status,
--                    'Mobile User Created Successfully' AS ResultMessage;

--          END
--          ELSE
--          BEGIN
--                    SELECT 'Failed' AS Status,
--                    'This User Allready Exits' AS ResultMessage
--                   -- ERROR_MESSAGE() AS ErrorMessage;
--          END

    
--         END TRY
--         BEGIN CATCH
--             SELECT 'Failed' AS Status,
--                    'Mobile User creation Failed' AS ResultMessage,
--                     ERROR_MESSAGE() AS ErrorMessage;
--         END CATCH
--     END


--     -- READ ALL
--     ELSE IF @Action = 'GetAllUsers'
--     BEGIN
--         SELECT * FROM MobileUsers WHERE IsActive = 1 AND CreatedBy = @CreatedBy order by id desc;
--     END

--     -- READ BY ID
--     ELSE IF @Action = 'GetUserByRecordId'
--     BEGIN
--         SELECT *  FROM MobileUsers  WHERE RecordId = @RecordId AND IsActive = 1;
--     END

--     ELSE IF @Action = 'UpdateUserByRecordId'
--     BEGIN
--         BEGIN TRY
--             UPDATE MobileUsers
--             SET
--                 FirstName    = @FirstName,
--                 LastName     = @LastName,
--                 Email    = @Email,
--                 MobileNumber = @MobileNumber,
--                 ModifiedBy   = @UpdatedBy,
--                 ModifiedAt   = GETUTCDATE()
--             WHERE RecordId = @RecordId
--               AND IsActive = 1;
    
--             SELECT 'Success' AS Status,
--                    'Mobile User Updated Successfully' AS ResultMessage;
--         END TRY
--         BEGIN CATCH
--             SELECT 'Failed' AS Status,
--                    'Mobile User Update Failed' AS ResultMessage,
--                     ERROR_MESSAGE() AS ErrorMessage;  -- captures the actual SQL error
--         END CATCH
--     END


--     -- DELETE (Soft Delete)
--     ELSE IF @Action = 'DeleteUserByRecordId'
--     BEGIN
--         BEGIN TRY
--               UPDATE MobileUsers  SET IsDeleted = 1,IsActive = 0, ModifiedBy=@UpdatedBy, ModifiedAt = GETUTCDATE()  WHERE RecordId = @RecordId;

--               UPDATE MobileJobs SET JobAssignedUser = 'Unassigned' Where JobStatus IN ('New') AND IsActive = 1

--              Select 'Success' As Status, 'Mobile User Deleted Successfully' as ResultMessage
--         END TRY
--         BEGIN CATCH
--             SELECT 'Failed' AS Status,
--                    'Mobile User Delete Failed' AS ResultMessage,
--                     ERROR_MESSAGE() AS ErrorMessage;  -- captures the actual SQL error
--         END CATCH
--     END

--          -- GET Mobile Sended Links
--     ELSE IF @Action = 'GetAllMobileJob'
--     BEGIN
--         SELECT *  FROM MobileJobs  WHERE  IsActive = 1 AND JobStatus = 'New' AND CreatedBy = @CreatedBy;
--     END

--      -- GET Mobile Jobs By User
--     ELSE IF @Action = 'GetAllAssignedMobileJobByUser'
--     BEGIN
        
--         IF EXISTS(SELECT RecordId FROM MobileUsers WHERE Email = @JobAssignedUser  AND IsActive = 1 AND GETUTCDATE() BETWEEN LicenseRegisterDate AND LicenseExpiryDate )
--         BEGIN
        
--             SELECT *  FROM MobileJobs  WHERE  JobAssignedUser = @JobAssignedUser AND IsActive = 1 AND JobStatus = 'New';

--         END
--         ELSE
--         BEGIN
--                Select 'Please Check License Code is Not activated or may be expired' AS ResultMessage
--         END
--     END

--      -- GET Mobile Jobs By User
--     ELSE IF @Action = 'RegisterLicensesCode'
--     BEGIN
--             IF EXISTS(SELECT RecordId  FROM MobileUsers  WHERE  LicenseCode = @LicenseKey AND IsActive = 1 )
--             BEGIN
--                    --  DECLARE @ExpiryDate DATETIME = DATEADD(YEAR, 1, GETUTCDATE());
--                      --DECLARE @RegisterDate DATETIME = GETUTCDATE();

--                   UPDATE MobileUsers Set IsRegistered = 1, LicenseActiveDate= GETUTCDATE(), ModifiedBy =  @UpdatedBy,  UserActive = 1 WHERE  LicenseCode =  @LicenseKey AND IsActive = 1 AND IsRegistered = 0

--                   Select 'Success' As Result ,
--                          'License is registered successfully' AS ResultMessage,
--                          (SELECT Email  FROM MobileUsers  WHERE  LicenseCode = @LicenseKey AND IsActive = 1) AS UserName,
--                          (SELECT LicenseRegisterDate  FROM MobileUsers  WHERE  LicenseCode = @LicenseKey AND IsActive = 1) AS LicenseRegisterDate,
--                          (SELECT LicenseExpiryDate  FROM MobileUsers  WHERE  LicenseCode = @LicenseKey AND IsActive = 1) AS LicenseExpiryDate       	
--             END
--             ELSE
--             BEGIN
--                 Select 'Error' As Result ,'License Code is All ready registered Or Invalid' AS ResultMessage
--             END
--     END 

--      -- GET Mobile Sended Links
--     ELSE IF @Action = 'GetMobileJobByRecordId'
--     BEGIN
--         SELECT * FROM MobileJobs  WHERE RecordId = @RecordId AND IsActive = 1;
--     END

--      -- Insert Mobile Sended Links
--     ELSE IF @Action = 'InsertMobileJob'
--     BEGIN
--          BEGIN TRY

--             IF NOT EXISTS(Select Top 1 RecordId FROM MobileJobs Where RecordIdForTableJoin = @RecordId AND IsActive = 1 AND JobStatus IN ('New'))
--             BEGIN
--                     INSERT INTO MobileJobs
--                     (
--                         ClientName, ClientCode, FormName, FormCode, CreatedBy, CreatedAt, 
--                         ModifiedBy, ModifiedAt, IsActive, IsDeleted, RecordIdForTableJoin,JobAssignedUser,JobInformation,
--                         JobSubmitionStartDate, JobSubmitionEndDate, JobStatus, JobSubmittedDate,
--                         JobNote, JobLink, Provision5, Provision6, Provision7, Provision8,
--                         Provision9, Provision10, Provision11, Provision12, Provision13,
--                         Provision14, Provision15,
--                         ProvisionDate3, ProvisionDate4, ProvisionDate5, ProvisionDate6,
--                         ProvisionDate7, ProvisionDate8, ProvisionDate9, ProvisionDate10,
--                         ProvisionDate11,
--                         ProvisionFlag1, ProvisionFlag2, ProvisionFlag3, ProvisionFlag4,
--                         ProvisionFlag5, ProvisionFlag6, ProvisionFlag7, ProvisionFlag8,
--                         ProvisionFlag9, ProvisionFlag10,
--                         ProvisionNumber1, ProvisionNumber2, ProvisionNumber3, ProvisionNumber4,
--                         ProvisionNumber5,
--                         ProvisionDecimal1, ProvisionDecimal2, ProvisionDecimal3, ProvisionDecimal4,
--                         ProvisionDecimal5,
--                         ProvisionGuid1, ProvisionGuid2, ProvisionGuid3, ProvisionGuid4,
--                         ProvisionGuid5
--                     )
--                     VALUES
--                     (
--                         NULL, @ClientCode, (SELECT TOP 1 ClientFormName FROM FormCSS Where FormCode = @FormCode), @FormCode, @CreatedBy, GETUTCDATE(),
--                         NULL, NULL, 1, 0, @RecordId,@JobAssignedUser,@JobInformation,
--                         GETUTCDATE(), DATEADD(DAY, 5, GETUTCDATE()), 'New', NULL,
--                         @JobNote, @JobLink, NULL, NULL, NULL, NULL,
--                         NULL, NULL, NULL, NULL, NULL,
--                         NULL, NULL,
--                         NULL, NULL, NULL, NULL,
--                         NULL, NULL, NULL, NULL,
--                         NULL,
--                         NULL, NULL, NULL, NULL,
--                         NULL, NULL, NULL, NULL,
--                         NULL, NULL,
--                         NULL, NULL, NULL, NULL,
--                         NULL,
--                         NULL, NULL, NULL, NULL,
--                         NULL,
--                         NULL, NULL, NULL, NULL,
--                         NULL
--                     );

--                     Select 'Success' As Status, 'Mobile Job Created Successfully' as ResultMessage, (SELECT Top 1 RecordId FROM MobileJobs WHERE Id = SCOPE_IDENTITY()) AS ResultGuid
--             END
--             ELSE
--             BEGIN
                    
--                     Update MobileJobs Set JobInformation = @JobInformation , JobNote = @JobNote, JobLink = @JobLink,
--                     JobSubmitionStartDate = GETUTCDATE(), JobSubmitionEndDate= DATEADD(DAY, 5, GETUTCDATE()), JobAssignedUser = @JobAssignedUser
--                     WHERE RecordIdForTableJoin = @RecordId;
--                     DECLARE @User VARCHAR(MAX) = (Select Top 1 JobAssignedUser FROM MobileJobs Where RecordIdForTableJoin = @RecordId  AND IsActive = 1);
--                   Select 'Success' As Status, CONCAT('Mobile Job Is Updated Of Assigned To ',@User) as ResultMessage, '' AS ResultGuid
--             END
--         END TRY
--         BEGIN CATCH
--             SELECT 'Failed' AS Status,
--                     ERROR_MESSAGE() AS ResultMessage,
--                     'Mobile Job create Failed' AS ErrorMessage;  -- captures the actual SQL error
                   
--         END CATCH

--     END

--      -- DELETE (Soft Delete)
--     ELSE IF @Action = 'DeleteMobileJobByRecordId'
--     BEGIN
--         BEGIN TRY
--               UPDATE MobileJobs  SET IsDeleted = 1,IsActive = 0, ModifiedBy=@UpdatedBy, ModifiedAt = GETUTCDATE()  WHERE RecordId = @RecordId;

--              Select 'Success' As Status, 'Mobile Job Is Deleted Successfully' as ResultMessage
--         END TRY
--         BEGIN CATCH
--             SELECT 'Failed' AS Status,
--                    'Mobile Job Is Delete Failed' AS ResultMessage,
--                     ERROR_MESSAGE() AS ErrorMessage;  -- captures the actual SQL error
--         END CATCH
--     END

--     ELSE IF @Action = 'UpdateMobileJobByRecordId'
--     BEGIN
--         BEGIN TRY
--             UPDATE MobileJobs
--             SET
--                 JobLink    = @JobLink,
--                 JobInformation     = @JobInformation,
--                 JobNote    = @JobNote,
--                 JobSubmitionStartDate  = CAST(@JobSubmitionStartDate AS DateTime),
--                 JobSubmitionEndDate =  CAST(@JobSubmitionEndDate  AS DateTime),
--                 JobAssignedUser = @JobAssignedUser,
--                 ModifiedBy   = @UpdatedBy,
--                 ModifiedAt   = GETUTCDATE()
--             WHERE RecordId = @RecordId
--               AND IsActive = 1;
    
--             SELECT 'Success' AS Status,
--                    'Mobile Job Updated Successfully' AS ResultMessage;
--         END TRY
--         BEGIN CATCH
--             SELECT 'Failed' AS Status,
--                    'Mobile Job Update Failed' AS ResultMessage,
--                     ERROR_MESSAGE() AS ErrorMessage;  -- captures the actual SQL error
--         END CATCH
--     END

--      ELSE IF @Action = 'UpdateMobileJobUserOnlyByRecordId'
--     BEGIN
--         BEGIN TRY
--             UPDATE MobileJobs
--             SET
--                 --JobLink    = @JobLink,
--               --  JobInformation     = @JobInformation,
--             --    JobNote    = @JobNote,
--            --     JobSubmitionStartDate  = CAST(@JobSubmitionStartDate AS DateTime),
--            --     JobSubmitionEndDate =  CAST(@JobSubmitionEndDate  AS DateTime),
--                 JobAssignedUser = @JobAssignedUser,
--                 ModifiedBy   = @UpdatedBy,
--                 ModifiedAt   = GETUTCDATE()
--             WHERE RecordId = @RecordId
--               AND IsActive = 1;
    
--             SELECT 'Success' AS Status,
--                    'Mobile Job Updated Successfully' AS ResultMessage;
--         END TRY
--         BEGIN CATCH
--             SELECT 'Failed' AS Status,
--                    'Mobile Job Update Failed' AS ResultMessage,
--                     ERROR_MESSAGE() AS ErrorMessage;  -- captures the actual SQL error
--         END CATCH
--     END

-- END;

