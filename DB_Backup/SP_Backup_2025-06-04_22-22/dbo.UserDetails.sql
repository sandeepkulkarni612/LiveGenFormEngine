CREATE PROCEDURE [dbo].[UserDetails]

	 @Method NVARCHAR(MAX) = null,

	 @FirstName NVARCHAR(MAX) = null,

	 @LastName NVARCHAR(MAX) = null,

	 @Email NVARCHAR(MAX) = null,

	 @MobileNumber NVARCHAR(MAX) = null,

	 @PhoneNumber NVARCHAR(MAX) = null,

	 @DateOfBirth Date = null,

	 @Gender NVARCHAR(MAX) = null,

	 @PermanentAddress NVARCHAR(MAX) = null,

	 @CurrentAddress NVARCHAR(MAX) = null,

	 @City NVARCHAR(MAX) = null,

	 @State NVARCHAR(MAX) = null,

	 @Country NVARCHAR(MAX) = null,

	 @ZipCode NVARCHAR(MAX) = null,

	 @ProfilePicture NVARCHAR(MAX) = null,

	 @WebLogin bit = 0,

	 @AppLogin bit = 0,

	 @PasswordHash NVARCHAR(MAX) = null,

	 @PasswordSalt NVARCHAR(MAX) = null,

	 @OutputMessage NVARCHAR(MAX) OUTPUT

AS

	BEGIN



	DECLARE @OldPassword VARCHAR(MAX) = null;

	DECLARE @message VARCHAR(MAX) = null;



	     BEGIN TRY

		 IF(@Method = 'UPDATE')

		  BEGIN



					IF EXISTS (SELECT RecordId FROM UserRegistration WHERE  Email = @Email)

					BEGIN

					        SET @OldPassword = (SELECT PasswordHash FROM UserRegistration WHERE Email = @Email )

							IF @PasswordHash IS NULL OR @PasswordHash = ''

							BEGIN

					         SET @PasswordHash = (SELECT PasswordHash FROM UserRegistration WHERE Email = @Email )

							 SET @PasswordSalt = (SELECT Salt FROM UserRegistration WHERE Email = @Email )

							 

							END



								UPDATE UserRegistration  SET 

										FirstName = @FirstName,

										LastName = @LastName,

										Email = @Email,

										MobileNumber = @MobileNumber,

										PhoneNumber = @PhoneNumber ,

										DateOfBirth = @DateOfBirth,

										Gender = @Gender,

										PermanentAddress =  @PermanentAddress,

										CurrentAddress = @CurrentAddress,

										City = @City,

										State = @State,

										Country = @Country,

										ZipCode =  @ZipCode,

										ProfilePicture = @ProfilePicture,

										WebLogin = @WebLogin,

										AppLogin = @AppLogin,

										PasswordHash = @PasswordHash ,

										Salt =  @PasswordSalt 

								WHERE Email = @Email

	

					END



					IF @OldPassword != @PasswordHash 

					BEGIN

						SET @message = 'Success : Password changed successfully.'		    

					END

					ELSE

					BEGIN

						SET @message = 'Success : User details updated successfully.'

					END



		  END



		  IF(@Method = 'GETDETAILSBYUSEREMAIL')

		  BEGIN



		     SELECT FirstName ,	LastName ,	Email,	MobileNumber,

					PhoneNumber,	DateOfBirth ,	Gender,	PermanentAddress, CurrentAddress, City ,

					State ,	Country ,	ZipCode,	ProfilePicture ,	WebLogin ,		AppLogin 

			FROM UserRegistration WHERE  Email = @Email

		     

		  END



		   SET @OutputMessage = @message;

		END TRY

		BEGIN CATCH

		    SET @OutputMessage = 'Error :' + ERROR_MESSAGE()

		END CATCH



PRINT @OutputMessage



END

GO

