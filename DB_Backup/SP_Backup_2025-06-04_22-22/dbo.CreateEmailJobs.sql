CREATE PROCEDURE [dbo].[CreateEmailJobs]

     @FormCode NVARCHAR(MAX) = null,

	 @FormName NVARCHAR(MAX) = null,	

	 @EmailType NVARCHAR(MAX) = null,	

	 @ToEmail NVARCHAR(MAX),

	 @CCEmail NVARCHAR(MAX) = null,

	 @BCCEmail NVARCHAR(MAX) = null,

	 @EmailSubject NVARCHAR(MAX)= null,	

	 @EmailBody NVARCHAR(MAX)= null ,

	 @FileAttachment NVARCHAR(MAX) = null,

	 @OTP NVARCHAR(MAX) = null,

	 @OutputMessage NVARCHAR(MAX) OUTPUT

AS

	BEGIN

		  DECLARE @ClientCode VARCHAR(MAX) = (Select ClientCode from FormCSS where FormCode = @FormCode );

		  SET @FormName = (Select FormName from FormCSS where FormCode = @FormCode );

		  --SET @FormCode = (Select FormCode from FormCSS where ClientFormName = @FormName );

	    BEGIN TRY

         INSERT INTO emailJobs ( [FromEmail], [RecipientEmail], [Subject], [EmailContent], [Status], [ScheduledTime], [SentTime], [RetryCount], [RecordID], 

		 [CreatedAt], [UpdatedAt], [FileAttachmentLink], [EmailCC], [EmailCCStatus],[EmailBCC] , [EmailBCCStatus] , [FinalStatus] , [LastRunTime], [EmailType], [ClientCode], [FormName], [FormCode] ) 

		  VALUES ('sandeep.kulkarni612@gmail.com', 

		  @ToEmail, 

		  @EmailSubject, 

		  @EmailBody, 

		  'Pending', 

		  GETUTCDATE(), 

		  GETUTCDATE(), 

		  '1', 

		  NEWID(), 

		  GETUTCDATE(),

		  NULL, 

		  @FileAttachment,--'F:\Sample_Project_Server\Grid Customize formats.xlsx',

		  @CCEmail, 

		  NULL,

		  @BCCEmail,

		  NULL,

		  NULL,

		  GETUTCDATE(),

		  @EmailType,

		  @ClientCode,

		  @FormName,

		  @FormCode

		  );



		  If(@EmailType = 'OTP')

		  BEGIN



					IF EXISTS (SELECT RecordId FROM UserRegistration WHERE  Email = @ToEmail)

					BEGIN

						UPDATE UserRegistration SET LoginWithOTP = @OTP WHERE Email=@ToEmail;

					END

					ELSE

					BEGIN



								INSERT INTO UserRegistration (

								    ItemLevel, ParentLevel, TaskLevel, ClientCode, FormName, FormCode, FormVersion,

								    UserEmail, UserFirstName, UserLastName, Latitude, Longitude, RequestStartTime, 

								    RequestCompleteTime, ProcessTime, RecordId, FlagActive, CreatedBy, CreatedDate, 

								    UpdatedBy, UpdatedDate, FirstName, LastName, Email, MobileNumber, PhoneNumber, 

								    DateOfBirth, Gender, PermanentAddress, CurrentAddress, City, State, Country, ZipCode, 

								    ProfilePicture, IsEmailVerified, IsPhoneVerified, RegistrationDate, LastLoginDate, 

								    Status, Role, WebLogin, AppLogin, PasswordHash, Salt, LoginWithOTP, Attempt, 

								    LoginToken, RefreshToken

								) 

								VALUES (

								   NULL, NULL, NULL, @ClientCode, @FormName, @FormCode, NULL,

								    @ToEmail, NULL, NULL, NULL, NULL, GETUTCDATE(), 

								    GETUTCDATE(), GETUTCDATE(), NEWID(), 1, 'System', GETUTCDATE(), NULL, NULL, 

								    NULL, NULL, @ToEmail, NULL, NULL, NULL, NULL,

								    NULL, NULL, NULL, NULL, NULL, NULL, 

								    NULL, 0, 0, GETDATE(), NULL, 'Active', 'User', 1, 0, 

								    NULL, NULL, @OTP, 0, NULL, NULL

								);



					END



		  END



		    SET @OutputMessage = 'Success : Email Job has been created successfully.'

		END TRY

		BEGIN CATCH

		    SET @OutputMessage = 'Error :' + ERROR_MESSAGE()

		END CATCH



PRINT @OutputMessage



END





--EXEC [dbo].[CreateEmailJobs] ''
GO

