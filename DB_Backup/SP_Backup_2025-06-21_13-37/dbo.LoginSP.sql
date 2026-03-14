

CREATE PROCEDURE [dbo].[LoginSP]

	@LoginType NVARCHAR(MAX) = null, -- Password , OTP

	@UserEmail NVARCHAR(MAX) = null, -- abc123@example.com

	@MobileNumber NVARCHAR(MAX) = null, 

	@Password NVARCHAR(MAX) = null-- Password/OTP

	--@OTP NVARCHAR(MAX) = null,

	--@EmailType NVARCHAR(MAX) = null ,

	--@OTP NVARCHAR(MAX) = null,

	--@OutputMessage NVARCHAR(MAX) OUTPUT

AS

BEGIN

    SET NOCOUNT ON;



    DECLARE @userExists NVARCHAR(MAX);



 --   --------------------------- 2 Time for Valid Email OTP Ana Password

	--IF(@EmailType = 'OTP')

	--BEGIN

	--		IF(@EmailType = 'OTP')

	--		BEGIN

	--					SELECT @userExists = Email

	--					FROM [UserRegistration]

	--					WHERE Email = @UserName AND LoginWithOTP = @Password;

	--		END

	--		ELSE

	--		BEGIN

	--				    SELECT @userExists = PasswordHash

	--					FROM [UserRegistration]

	--					WHERE Email = @UserName 

	--		END



	--		IF (@userExists IS NOT NULL)

	--		BEGIN

	--		    SET @OutputMessage = @userExists;

	--		END

	--		ELSE

	--		BEGIN

	--		    SET @OutputMessage = @userExists;

	--		END

	--END



	--IF(@EmailType = 'ValidOrNot')

	--BEGIN

	    

	--	    SELECT @userExists = [Status]

	--		FROM [EmailJobs]

	--		WHERE RecipientEmail =  @UserName 



	--		 SET @OutputMessage = @userExists;

	--END





	IF(@LoginType = 'OTP')

	BEGIN				

				SELECT [Email] FROM [UserRegistration]	WHERE (Email = @UserEmail OR MobileNumber = @UserEmail) AND LoginWithOTP = @Password;

	END



	IF(@LoginType = 'Password')

	BEGIN

				SELECT [Email], [PasswordHash], [Salt] FROM [UserRegistration] WHERE (Email = @UserEmail OR MobileNumber = @UserEmail);

	END



	IF(@LoginType = 'IsPasswordSetOrNot')

	BEGIN

				SELECT [Email], [PasswordHash], [Salt] FROM [UserRegistration] WHERE (Email = @UserEmail OR MobileNumber = @UserEmail);

	END



END

GO

